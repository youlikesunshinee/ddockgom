import "server-only";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import Redis from "ioredis";
import {
  DuplicateError,
  type DailyCompletionRow,
  type LearningRecordRow,
  type SentenceRecordRow,
  type Stage2Row,
  type Stage3Row,
  type Store,
  type StudentRow,
  type VocabRow,
  type WeeklySetRow,
} from "./store";

// ─────────────────────────────────────────────────────────────
// 버셀 저장소 (Redis). 버셀 Storage 탭에서 붙이면 열쇠가 자동으로 생깁니다:
//  - Upstash: KV_REST_API_URL·KV_REST_API_TOKEN (또는 UPSTASH_REDIS_REST_URL·_TOKEN) → 웹(REST)으로
//  - 그 밖의 Redis: REDIS_URL (redis://…) → 직접 연결
// (Connection Name 칸을 비워 둬야 이 이름 그대로 들어옵니다)
//
// 한 번에 다 읽고 쓰지 않도록 작게 나눠 둡니다 (1년 치가 쌓여도 빠르게):
//   dd:st        학생 id → 학생            dd:st_no   번호 → 학생 id
//   dd:wsi:{학생} 주 묶음 id → 주 묶음      dd:ws_owner 주 묶음 id → 학생 id
//   dd:lr        주 묶음 id → 문제 기록[]   dd:sr      주 묶음 id → 4단계 문장 기록
//   dd:dc        학생 id → 하루 완료[]      dd:banned  금지어 모음
//   dd:ov:{vocab|stage2|stage3}  "학년-번호" → 교사가 고친 학습 데이터 (원본은 data/seed/*.json)
// ─────────────────────────────────────────────────────────────

const URL_ = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
const TOKEN = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
/** 버셀 Redis 연결이 주는 주소 (redis://… 또는 rediss://…) */
const TCP_URL = () => process.env.REDIS_URL || process.env.KV_URL || "";
const restMode = () => Boolean(URL_() && TOKEN());
export const hasRedis = () => restMode() || Boolean(TCP_URL());

type Arg = string | number;
type Reply = { result?: unknown; error?: string };

// REDIS_URL 방식: 서버 안에서 연결 하나를 계속 씀
let tcp: Redis | null = null;
function client(): Redis {
  if (!tcp) {
    tcp = new Redis(TCP_URL(), { maxRetriesPerRequest: 3, enableAutoPipelining: true, lazyConnect: false });
    tcp.on("error", (e) => console.error("Redis 연결 오류:", e.message));
  }
  return tcp;
}
/** ioredis 는 없는 값을 null, 해시/목록을 배열로 돌려줌 → REST 와 같은 모양 */
const tcpCmd = (args: Arg[]) => client().call(String(args[0]), ...args.slice(1).map(String));

async function call(pathPart: string, body: unknown): Promise<unknown> {
  const res = await fetch(URL_() + pathPart, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN()}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`저장소 오류 ${res.status}: ${await res.text()}`);
  return res.json();
}
async function cmd<T = unknown>(...args: Arg[]): Promise<T> {
  if (!restMode()) return (await tcpCmd(args)) as T;
  const r = (await call("", args)) as Reply;
  if (r.error) throw new Error(`저장소 오류: ${r.error}`);
  return r.result as T;
}
async function pipe(cmds: Arg[][]): Promise<unknown[]> {
  if (cmds.length === 0) return [];
  if (!restMode()) return Promise.all(cmds.map(tcpCmd));
  const rs =(await call("/pipeline", cmds)) as Reply[];
  return rs.map((r) => {
    if (r.error) throw new Error(`저장소 오류: ${r.error}`);
    return r.result;
  });
}

const parse = <T>(v: unknown): T | null => (typeof v === "string" ? (JSON.parse(v) as T) : null);
const parseAll = <T>(vs: unknown): T[] => (Array.isArray(vs) ? vs.map((v) => parse<T>(v)).filter((v) => v !== null) : []);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 같은 것을 동시에 고치지 않게 잠깐 잠금 (두 번 누르기·동시 요청 대비) */
async function withLock<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const key = `dd:lock:${name}`;
  const token = randomUUID();
  for (let i = 0; ; i++) {
    if ((await cmd("SET", key, token, "NX", "PX", 8000)) === "OK") break;
    if (i > 80) throw new Error("저장소가 바빠요. 잠시 뒤 다시 해 주세요.");
    await sleep(60 + Math.random() * 60);
  }
  try {
    return await fn();
  } finally {
    // 내 잠금일 때만 풂
    await cmd("EVAL", "if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) else return 0 end", 1, key, token);
  }
}

// ── 학습 데이터: 원본 파일 + 교사가 고친 것 ──
type SeedName = "vocab" | "stage2" | "stage3";
type SeedRow = { grade: number; no: number };
const fileCache = new Map<SeedName, SeedRow[]>();
async function seedFile<T extends SeedRow>(name: SeedName): Promise<T[]> {
  if (!fileCache.has(name)) {
    const file = path.join(process.cwd(), "data", "seed", `${name}.json`);
    try {
      fileCache.set(name, JSON.parse(await readFile(file, "utf8")));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      fileCache.set(name, []);
    }
  }
  return fileCache.get(name) as T[];
}
const rowKey = (r: SeedRow) => `${r.grade}-${r.no}`;
async function seed<T extends SeedRow>(name: SeedName): Promise<T[]> {
  const [rows, ov] = await Promise.all([seedFile<T>(name), cmd<unknown[]>("HVALS", `dd:ov:${name}`)]);
  const over = parseAll<T>(ov);
  if (over.length === 0) return rows;
  const map = new Map(rows.map((r) => [rowKey(r), r]));
  for (const r of over) map.set(rowKey(r), r);
  return [...map.values()].sort((a, b) => a.grade - b.grade || a.no - b.no);
}
async function patchSeed<T extends SeedRow>(name: SeedName, grade: number, no: number, patch: Partial<T>) {
  await withLock(`ov:${name}`, async () => {
    const cur = (await seed<T>(name)).find((r) => r.grade === grade && r.no === no);
    if (!cur) return;
    await cmd("HSET", `dd:ov:${name}`, `${grade}-${no}`, JSON.stringify({ ...cur, ...patch }));
  });
}
async function upsertSeed<T extends SeedRow>(name: SeedName, incoming: T[]) {
  if (incoming.length === 0) return;
  await withLock(`ov:${name}`, async () => {
    const cur = new Map((await seed<T>(name)).map((r) => [rowKey(r), r]));
    const args: Arg[] = [];
    for (const r of incoming) args.push(rowKey(r), JSON.stringify({ ...cur.get(rowKey(r)), ...r }));
    // 한 번에 너무 크지 않게 나눠 씀
    const cmds: Arg[][] = [];
    for (let i = 0; i < args.length; i += 400) cmds.push(["HSET", `dd:ov:${name}`, ...args.slice(i, i + 400)]);
    await pipe(cmds);
  });
}
const byGrade = <T extends SeedRow>(rows: T[], g: number) => rows.filter((r) => r.grade === g).sort((a, b) => a.no - b.no);
const countBy = (rows: SeedRow[]) => [1, 2, 3, 4, 5, 6].map((g) => rows.filter((r) => r.grade === g).length);

// ── 학생·주 묶음 ──
const getStudent = async (id: string) => parse<StudentRow>(await cmd("HGET", "dd:st", id));
const studentSets = async (sid: string) => parseAll<WeeklySetRow>(await cmd("HVALS", `dd:wsi:${sid}`));
const studentIds = async () => (await cmd<string[]>("HKEYS", "dd:st")) ?? [];
const since = (at: string | undefined, s?: string) => !s || (at ?? "") >= s;
const byCreated = (a: { created_at: string }, b: { created_at: string }) => a.created_at.localeCompare(b.created_at);

async function getSet(id: string): Promise<{ sid: string; set: WeeklySetRow } | null> {
  const sid = await cmd<string | null>("HGET", "dd:ws_owner", id);
  if (!sid) return null;
  const set = parse<WeeklySetRow>(await cmd("HGET", `dd:wsi:${sid}`, id));
  return set ? { sid, set } : null;
}
async function changeSet(id: string, fn: (w: WeeklySetRow) => boolean): Promise<boolean> {
  return withLock(`ws:${id}`, async () => {
    const got = await getSet(id);
    if (!got || !fn(got.set)) return false;
    await cmd("HSET", `dd:wsi:${got.sid}`, id, JSON.stringify(got.set));
    return true;
  });
}
/** 묶음 id 들로 해시에서 꺼내기 */
async function hmget(key: string, ids: string[]): Promise<unknown[]> {
  return ids.length ? ((await cmd<unknown[]>("HMGET", key, ...ids)) ?? []) : [];
}

export const redisStore: Store = {
  kind: "redis",

  async listRecords(q = {}) {
    const lists = q.studentId
      ? await hmget("dd:lr", await cmd<string[]>("HKEYS", `dd:wsi:${q.studentId}`))
      : await cmd<unknown[]>("HVALS", "dd:lr");
    return parseAll<LearningRecordRow[]>(lists)
      .flat()
      .filter((r) => (!q.studentId || r.student_id === q.studentId) && since(r.created_at, q.since));
  },
  async listCompletions(q = {}) {
    const s = q.since?.slice(0, 10);
    const lists = q.studentId ? [await cmd("HGET", "dd:dc", q.studentId)] : await cmd<unknown[]>("HVALS", "dd:dc");
    return parseAll<DailyCompletionRow[]>(lists)
      .flat()
      .filter((c) => !s || c.day >= s);
  },
  async listAllWeeklySets(studentId) {
    const ids = studentId ? [studentId] : await studentIds();
    const lists = await pipe(ids.map((sid) => ["HVALS", `dd:wsi:${sid}`]));
    return lists.flatMap((l) => parseAll<WeeklySetRow>(l)).sort(byCreated);
  },
  async getSentenceRecord(weeklySetId) {
    return parse<SentenceRecordRow>(await cmd("HGET", "dd:sr", weeklySetId));
  },
  async saveSentenceRecord(row) {
    await withLock(`sr:${row.weekly_set_id}`, async () => {
      const old = parse<SentenceRecordRow>(await cmd("HGET", "dd:sr", row.weekly_set_id));
      const next = old ? { ...old, ...row } : { ...row, id: randomUUID(), created_at: new Date().toISOString() };
      await cmd("HSET", "dd:sr", row.weekly_set_id, JSON.stringify(next));
    });
  },
  async listSentenceRecords(q = {}) {
    const lists = q.studentId
      ? await hmget("dd:sr", await cmd<string[]>("HKEYS", `dd:wsi:${q.studentId}`))
      : await cmd<unknown[]>("HVALS", "dd:sr");
    return parseAll<SentenceRecordRow>(lists)
      .filter((s) => since(s.created_at, q.since))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async listBannedWords() {
    return ((await cmd<string[]>("SMEMBERS", "dd:banned")) ?? []).sort();
  },
  async addBannedWord(word) {
    await cmd("SADD", "dd:banned", word);
  },
  async removeBannedWord(word) {
    await cmd("SREM", "dd:banned", word);
  },

  updateVocab: (g, n, patch) => patchSeed<VocabRow>("vocab", g, n, patch),
  updateStage2: (g, n, patch) => patchSeed<Stage2Row>("stage2", g, n, patch),
  updateStage3: (g, n, patch) => patchSeed<Stage3Row>("stage3", g, n, patch),
  async upsertContent(vocab, stage3) {
    await upsertSeed("vocab", vocab);
    await upsertSeed("stage3", stage3);
  },

  async resetStudents() {
    const ids = await studentIds();
    await cmd("DEL", "dd:st", "dd:st_no", "dd:ws_owner", "dd:lr", "dd:dc", "dd:sr", ...ids.map((id) => `dd:wsi:${id}`));
  },

  listVocab: async (g) => byGrade(await seed<VocabRow>("vocab"), g),
  listStage2: async (g) => byGrade(await seed<Stage2Row>("stage2"), g),
  listStage3: async (g) => byGrade(await seed<Stage3Row>("stage3"), g),
  async contentSummary() {
    const [v, s2, s3] = await Promise.all([seed("vocab"), seed("stage2"), seed<Stage3Row>("stage3")]);
    return { vocab: countBy(v), stage2: countBy(s2), stage3: countBy(s3), stage3Reviewed: s3.filter((q) => q.reviewed).length };
  },

  async latestWeeklySet(studentId) {
    return (await studentSets(studentId)).sort(byCreated).at(-1) ?? null;
  },
  async listWeeklySets(studentId, grade) {
    return (await studentSets(studentId)).filter((w) => w.grade === grade).sort(byCreated);
  },
  async createWeeklySet(row) {
    const full: WeeklySetRow = {
      ...row,
      id: randomUUID(),
      next_stage: 1,
      last_done_date: null,
      created_at: new Date().toISOString(),
      completed_at: null,
    };
    await pipe([
      ["HSET", `dd:wsi:${row.student_id}`, full.id, JSON.stringify(full)],
      ["HSET", "dd:ws_owner", full.id, row.student_id],
    ]);
    return full;
  },
  advanceWeeklySet(id, fromStage, day) {
    return changeSet(id, (w) => {
      if (w.next_stage !== fromStage) return false;
      w.next_stage = fromStage + 1;
      w.last_done_date = day;
      if (w.next_stage >= 6) w.completed_at = new Date().toISOString();
      return true;
    });
  },
  async setWeeklySetDay(id, day) {
    await changeSet(id, (w) => {
      w.last_done_date = day;
      return true;
    });
  },
  async addLearningRecord(rec) {
    await withLock(`lr:${rec.weekly_set_id}`, async () => {
      const list = parse<LearningRecordRow[]>(await cmd("HGET", "dd:lr", rec.weekly_set_id)) ?? [];
      if (list.some((r) => r.stage === rec.stage && r.no === rec.no)) return;
      list.push({ ...rec, created_at: new Date().toISOString() });
      await cmd("HSET", "dd:lr", rec.weekly_set_id, JSON.stringify(list));
    });
  },
  async listLearningRecords(weeklySetId, stage) {
    const list = parse<LearningRecordRow[]>(await cmd("HGET", "dd:lr", weeklySetId)) ?? [];
    return list.filter((r) => r.stage === stage);
  },
  async addDailyCompletion(row) {
    await withLock(`dc:${row.student_id}`, async () => {
      const list = (parse<DailyCompletionRow[]>(await cmd("HGET", "dd:dc", row.student_id)) ?? []).filter(
        (c) => !(c.day === row.day && c.stage === row.stage),
      );
      list.push(row);
      await cmd("HSET", "dd:dc", row.student_id, JSON.stringify(list));
    });
  },
  async getDailyCompletion(studentId, day, stage) {
    const list = parse<DailyCompletionRow[]>(await cmd("HGET", "dd:dc", studentId)) ?? [];
    return list.find((c) => c.day === day && c.stage === stage) ?? null;
  },

  getStudent,
  async getStudentByNumber(number) {
    const id = await cmd<string | null>("HGET", "dd:st_no", number);
    return id ? getStudent(id) : null;
  },
  async listStudents() {
    return parseAll<StudentRow>(await cmd("HVALS", "dd:st")).sort((a, b) => a.number - b.number);
  },
  async addStudent(number, nickname) {
    const row: StudentRow = {
      id: randomUUID(),
      number,
      nickname,
      pin_hash: null,
      session_version: 1,
      failed_attempts: 0,
      locked_until: null,
      current_grade: null,
      current_week: 0,
      diagnosis: null,
      rediagnosis_allowed: false,
      story_seen: false,
      scenes_seen: {},
      graduated: false,
      created_at: new Date().toISOString(),
    };
    // 번호 자리를 먼저 차지 (같은 번호 두 명 방지)
    if ((await cmd<number>("HSETNX", "dd:st_no", number, row.id)) === 0) throw new DuplicateError();
    await cmd("HSET", "dd:st", row.id, JSON.stringify(row));
    return row;
  },
  updateStudent(id, patch, opts) {
    return withLock(`st:${id}`, async () => {
      const s = await getStudent(id);
      if (!s || (opts?.onlyIfNoPin && s.pin_hash)) return false;
      await cmd("HSET", "dd:st", id, JSON.stringify({ ...s, ...patch }));
      return true;
    });
  },
};
