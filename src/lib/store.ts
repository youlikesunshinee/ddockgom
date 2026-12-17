import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";
import { db } from "./db";
import { hasRedis, redisStore } from "./store-redis";

// ─────────────────────────────────────────────────────────────
// 저장소 한 곳.
//  - .env.local 에 SUPABASE_URL·SUPABASE_SECRET_KEY 가 있으면 → Supabase
//  - 버셀 저장소(Upstash Redis) 키가 있으면 → Redis (store-redis.ts)
//  - 없으면 (개발 중에만) → 내 PC의 .local-data/db.json 파일
// 화면·동작 코드는 store() 만 부르므로, 나중에 키만 넣으면 Supabase 로 바뀝니다.
// ─────────────────────────────────────────────────────────────

export type StudentRow = {
  id: string;
  number: number;
  nickname: string;
  pin_hash: string | null;
  session_version: number;
  failed_attempts: number;
  locked_until: string | null;
  current_grade: number | null;
  current_week: number;
  /** 진단 결과 {"1":5,...,"6":2,"assigned":3,"at":"..."} */
  diagnosis: Diagnosis | null;
  rediagnosis_allowed: boolean;
  story_seen: boolean;
  /** 본 특별 장면 {"half_g3":true,"thanks_g3":true,"again_g4":true} */
  scenes_seen: Record<string, boolean>;
  /** 6학년까지 모두 마침 */
  graduated: boolean;
  created_at: string;
};
export type Diagnosis = { scores: Record<string, number>; assigned: number; at: string };

export type StudentPatch = Partial<Omit<StudentRow, "id" | "number" | "created_at">>;

// ── 학습 데이터 (엑셀 → npm run seed:build → data/seed/*.json) ──
export type VocabRow = {
  grade: number;
  no: number;
  category: string;
  word: string;
  pos: string;
  meaning: string;
  example: string;
};
export type Stage2Row = {
  grade: number;
  no: number;
  qtype: string;
  question: string;
  options: string[];
  answer_index: number;
  hint1: string;
  hint2: string;
  explanation: string;
};
/** blanked 안의 {{빈칸}} 자리에 options 중 하나가 들어갑니다 */
export type Stage3Row = {
  grade: number;
  no: number;
  blanked: string;
  answer_form: string;
  options: string[];
  answer_index: number;
  method: string;
  reviewed: boolean;
};
export type ContentSummary = {
  /** 학년(1~6)별 개수 */
  vocab: number[];
  stage2: number[];
  stage3: number[];
  stage3Reviewed: number;
};

// ── 학생 학습 ──
/** 학생별 한 주 묶음 (단어 8개, 하루 한 단계) */
export type WeeklySetRow = {
  id: string;
  student_id: string;
  grade: number;
  week_no: number;
  word_nos: number[];
  /** 다음에 할 단계 1~5, 6 = 한 주 끝 */
  next_stage: number;
  is_review_week: boolean;
  /** 마지막으로 단계를 마친 한국 날짜 (YYYY-MM-DD). 하루 한 단계 제한용 */
  last_done_date: string | null;
  created_at: string;
  completed_at: string | null;
};
export type NewWeeklySet = Pick<WeeklySetRow, "student_id" | "grade" | "week_no" | "word_nos" | "is_review_week">;

/** 문제 1개 = 1행. 같은 묶음·단계·단어는 첫 기록만 남습니다 */
export type LearningRecordRow = {
  student_id: string;
  weekly_set_id: string;
  grade: number;
  no: number;
  stage: 2 | 3 | 5;
  first_try_correct: boolean;
  used_hint: boolean;
  created_at?: string;
};

export type DailyCompletionRow = {
  student_id: string;
  day: string;
  stage: number;
  correct: number | null;
  total: number | null;
};

/** 4단계 문장 한 번 쓴 것 */
export type SentenceAttempt = {
  text: string;
  /** 똑곰이 말 (격려 + 생각 이끄는 질문) */
  question: string;
  /** 별햄이 단서 */
  clue: string;
  passed: boolean;
  flagged: boolean;
  fallback: boolean;
  at: string;
};
export type SentenceWord = { grade: number; no: number; word: string };
/** 4단계: 한 주 묶음당 1행 */
export type SentenceRecordRow = {
  id: string;
  student_id: string;
  weekly_set_id: string;
  words: SentenceWord[];
  attempts: SentenceAttempt[];
  flagged: boolean;
  used_fallback: boolean;
  created_at: string;
};

/** 기록 찾기 조건: 학생 한 명만 / 이 시각(ISO) 이후만 */
export type RecordQuery = { studentId?: string; since?: string };

export class DuplicateError extends Error {}

export interface Store {
  // ── 기록 모아 보기 (교사 현황판·승급 판정) ──
  listRecords(q?: RecordQuery): Promise<LearningRecordRow[]>;
  /** since 는 날짜(YYYY-MM-DD) 앞부분만 비교 */
  listCompletions(q?: RecordQuery): Promise<DailyCompletionRow[]>;
  listAllWeeklySets(studentId?: string): Promise<WeeklySetRow[]>;
  getSentenceRecord(weeklySetId: string): Promise<SentenceRecordRow | null>;
  saveSentenceRecord(row: Omit<SentenceRecordRow, "id" | "created_at">): Promise<void>;
  listSentenceRecords(q?: RecordQuery): Promise<SentenceRecordRow[]>;

  // ── 금지어 ──
  listBannedWords(): Promise<string[]>;
  addBannedWord(word: string): Promise<void>;
  removeBannedWord(word: string): Promise<void>;

  // ── 학습 데이터 고치기 (교사) ──
  updateVocab(grade: number, no: number, patch: Partial<Omit<VocabRow, "grade" | "no">>): Promise<void>;
  updateStage2(grade: number, no: number, patch: Partial<Omit<Stage2Row, "grade" | "no">>): Promise<void>;
  updateStage3(grade: number, no: number, patch: Partial<Omit<Stage3Row, "grade" | "no">>): Promise<void>;
  /** 엑셀 업로드: 어휘와 새로 만든 3단계 빈칸을 한꺼번에 덮어쓰기 */
  upsertContent(vocab: VocabRow[], stage3: Stage3Row[]): Promise<void>;

  /** 새 학년 시작: 학생과 학생 기록을 모두 지움 (어휘·문제·금지어는 남김) */
  resetStudents(): Promise<void>;

  kind: "supabase" | "redis" | "local";
  listVocab(grade: number): Promise<VocabRow[]>;
  listStage2(grade: number): Promise<Stage2Row[]>;
  listStage3(grade: number): Promise<Stage3Row[]>;
  contentSummary(): Promise<ContentSummary>;

  latestWeeklySet(studentId: string): Promise<WeeklySetRow | null>;
  listWeeklySets(studentId: string, grade: number): Promise<WeeklySetRow[]>;
  createWeeklySet(row: NewWeeklySet): Promise<WeeklySetRow>;
  /** next_stage 가 fromStage 일 때만 한 칸 올림 (두 번 눌러도 한 번만). 올렸으면 true */
  advanceWeeklySet(id: string, fromStage: number, day: string): Promise<boolean>;
  /** 개발용: 하루 제한 풀기 */
  setWeeklySetDay(id: string, day: string | null): Promise<void>;
  addLearningRecord(rec: LearningRecordRow): Promise<void>;
  listLearningRecords(weeklySetId: string, stage: number): Promise<LearningRecordRow[]>;
  addDailyCompletion(row: DailyCompletionRow): Promise<void>;
  getDailyCompletion(studentId: string, day: string, stage: number): Promise<DailyCompletionRow | null>;
  getStudent(id: string): Promise<StudentRow | null>;
  getStudentByNumber(number: number): Promise<StudentRow | null>;
  listStudents(): Promise<StudentRow[]>;
  addStudent(number: number, nickname: string): Promise<StudentRow>;
  /** onlyIfNoPin: 비밀번호가 아직 없을 때만 바꿈 (동시에 두 번 정하는 것 방지). 바뀌었으면 true */
  updateStudent(id: string, patch: StudentPatch, opts?: { onlyIfNoPin?: boolean }): Promise<boolean>;
}

const hasSupabase = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);

/** 페이지 맨 앞에서 부릅니다. 요청마다 새로 그리게 하고, 저장소를 쓸 수 있는지 알려 줍니다. */
export async function storeReady() {
  await connection();
  // 배포(production)에서는 파일 저장이 안 되므로 버셀 저장소(Redis)나 Supabase 가 꼭 있어야 합니다.
  return hasSupabase() || hasRedis() || process.env.NODE_ENV !== "production";
}

export function store(): Store {
  if (hasSupabase()) return supabaseStore;
  if (hasRedis()) return redisStore;
  return localStore;
}

// ── Supabase ────────────────────────────────────────────────
const COLS =
  "id, number, nickname, pin_hash, session_version, failed_attempts, locked_until, current_grade, current_week, diagnosis, rediagnosis_allowed, story_seen, scenes_seen, graduated, created_at";

const GRADES = [1, 2, 3, 4, 5, 6];

async function sbList<T>(table: string, grade: number): Promise<T[]> {
  // 학년마다 200행이라 한 번에 받음 (Supabase 기본 한도 1000행 안쪽)
  const { data, error } = await db().from(table).select("*").eq("grade", grade).order("no");
  if (error) throw error;
  return data as T[];
}

async function sbCount(table: string, grade: number, reviewedOnly = false) {
  let q = db().from(table).select("no", { count: "exact", head: true }).eq("grade", grade);
  if (reviewedOnly) q = q.eq("reviewed", true);
  const { count, error } = await q;
  if (error) throw error;
  return count ?? 0;
}

/** 1000행 한도를 넘어도 모두 받기 */
async function sbAll<T>(make: () => { range(a: number, b: number): PromiseLike<{ data: unknown; error: unknown }> }) {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await make().range(from, from + 999);
    if (error) throw error;
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}

const supabaseStore: Store = {
  kind: "supabase",
  listRecords(q = {}) {
    return sbAll<LearningRecordRow>(() => {
      let b = db().from("learning_records").select("*").order("id");
      if (q.studentId) b = b.eq("student_id", q.studentId);
      if (q.since) b = b.gte("created_at", q.since);
      return b;
    });
  },
  listCompletions(q = {}) {
    return sbAll<DailyCompletionRow>(() => {
      let b = db().from("daily_completions").select("*").order("day");
      if (q.studentId) b = b.eq("student_id", q.studentId);
      if (q.since) b = b.gte("day", q.since.slice(0, 10));
      return b;
    });
  },
  listAllWeeklySets(studentId) {
    return sbAll<WeeklySetRow>(() => {
      let b = db().from("weekly_sets").select("*").order("created_at");
      if (studentId) b = b.eq("student_id", studentId);
      return b;
    });
  },
  async getSentenceRecord(weeklySetId) {
    const { data, error } = await db().from("sentence_records").select("*").eq("weekly_set_id", weeklySetId).maybeSingle();
    if (error) throw error;
    return data;
  },
  async saveSentenceRecord(row) {
    const { error } = await db().from("sentence_records").upsert(row, { onConflict: "weekly_set_id" });
    if (error) throw error;
  },
  listSentenceRecords(q = {}) {
    return sbAll<SentenceRecordRow>(() => {
      let b = db().from("sentence_records").select("*").order("created_at", { ascending: false });
      if (q.studentId) b = b.eq("student_id", q.studentId);
      if (q.since) b = b.gte("created_at", q.since);
      return b;
    });
  },
  async listBannedWords() {
    const { data, error } = await db().from("banned_words").select("word").order("word");
    if (error) throw error;
    return data.map((r) => r.word as string);
  },
  async addBannedWord(word) {
    const { error } = await db().from("banned_words").upsert({ word }, { onConflict: "word", ignoreDuplicates: true });
    if (error) throw error;
  },
  async removeBannedWord(word) {
    const { error } = await db().from("banned_words").delete().eq("word", word);
    if (error) throw error;
  },
  async updateVocab(grade, no, patch) {
    const { error } = await db().from("vocab").update(patch).eq("grade", grade).eq("no", no);
    if (error) throw error;
  },
  async updateStage2(grade, no, patch) {
    const { error } = await db()
      .from("stage2_questions")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("grade", grade)
      .eq("no", no);
    if (error) throw error;
  },
  async updateStage3(grade, no, patch) {
    const { error } = await db().from("stage3_blanks").update(patch).eq("grade", grade).eq("no", no);
    if (error) throw error;
  },
  async upsertContent(vocab, stage3) {
    for (let i = 0; i < vocab.length; i += 200) {
      const { error } = await db().from("vocab").upsert(vocab.slice(i, i + 200), { onConflict: "grade,no" });
      if (error) throw error;
    }
    for (let i = 0; i < stage3.length; i += 200) {
      const { error } = await db().from("stage3_blanks").upsert(stage3.slice(i, i + 200), { onConflict: "grade,no" });
      if (error) throw error;
    }
  },
  async resetStudents() {
    // 학생을 지우면 묶음·기록·문장·완료 기록이 함께 지워짐 (on delete cascade)
    const { error } = await db().from("students").delete().not("id", "is", null);
    if (error) throw error;
  },
  listVocab: (g) => sbList<VocabRow>("vocab", g),
  listStage2: (g) => sbList<Stage2Row>("stage2_questions", g),
  listStage3: (g) => sbList<Stage3Row>("stage3_blanks", g),
  async contentSummary() {
    const [vocab, stage2, stage3, reviewed] = await Promise.all([
      Promise.all(GRADES.map((g) => sbCount("vocab", g))),
      Promise.all(GRADES.map((g) => sbCount("stage2_questions", g))),
      Promise.all(GRADES.map((g) => sbCount("stage3_blanks", g))),
      Promise.all(GRADES.map((g) => sbCount("stage3_blanks", g, true))),
    ]);
    return { vocab, stage2, stage3, stage3Reviewed: reviewed.reduce((a, b) => a + b, 0) };
  },
  async latestWeeklySet(studentId) {
    const { data, error } = await db()
      .from("weekly_sets")
      .select("*")
      .eq("student_id", studentId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data;
  },
  async listWeeklySets(studentId, grade) {
    const { data, error } = await db()
      .from("weekly_sets")
      .select("*")
      .eq("student_id", studentId)
      .eq("grade", grade)
      .order("created_at");
    if (error) throw error;
    return data;
  },
  async createWeeklySet(row) {
    const { data, error } = await db().from("weekly_sets").insert(row).select("*").single();
    if (error) throw error;
    return data;
  },
  async advanceWeeklySet(id, fromStage, day) {
    const next = fromStage + 1;
    const { data, error } = await db()
      .from("weekly_sets")
      .update({ next_stage: next, last_done_date: day, ...(next >= 6 ? { completed_at: new Date().toISOString() } : {}) })
      .eq("id", id)
      .eq("next_stage", fromStage)
      .select("id");
    if (error) throw error;
    return data.length > 0;
  },
  async setWeeklySetDay(id, day) {
    const { error } = await db().from("weekly_sets").update({ last_done_date: day }).eq("id", id);
    if (error) throw error;
  },
  async addLearningRecord(rec) {
    const { error } = await db()
      .from("learning_records")
      .upsert(rec, { onConflict: "weekly_set_id,stage,no", ignoreDuplicates: true });
    if (error) throw error;
  },
  async listLearningRecords(weeklySetId, stage) {
    const { data, error } = await db()
      .from("learning_records")
      .select("*")
      .eq("weekly_set_id", weeklySetId)
      .eq("stage", stage);
    if (error) throw error;
    return data;
  },
  async addDailyCompletion(row) {
    const { error } = await db()
      .from("daily_completions")
      .upsert(row, { onConflict: "student_id,day,stage" });
    if (error) throw error;
  },
  async getDailyCompletion(studentId, day, stage) {
    const { data, error } = await db()
      .from("daily_completions")
      .select("*")
      .eq("student_id", studentId)
      .eq("day", day)
      .eq("stage", stage)
      .maybeSingle();
    if (error) throw error;
    return data;
  },
  async getStudent(id) {
    const { data, error } = await db().from("students").select(COLS).eq("id", id).maybeSingle();
    if (error) throw error;
    return data;
  },
  async getStudentByNumber(number) {
    const { data, error } = await db().from("students").select(COLS).eq("number", number).maybeSingle();
    if (error) throw error;
    return data;
  },
  async listStudents() {
    const { data, error } = await db().from("students").select(COLS).order("number");
    if (error) throw error;
    return data;
  },
  async addStudent(number, nickname) {
    const { data, error } = await db().from("students").insert({ number, nickname }).select(COLS).single();
    if (error) {
      if (error.code === "23505") throw new DuplicateError();
      throw error;
    }
    return data;
  },
  async updateStudent(id, patch, opts) {
    let q = db().from("students").update(patch).eq("id", id);
    if (opts?.onlyIfNoPin) q = q.is("pin_hash", null);
    const { data, error } = await q.select("id");
    if (error) throw error;
    return data.length > 0;
  },
};

// ── 로컬 파일 (개발용) ──────────────────────────────────────
type LocalData = {
  students: StudentRow[];
  weekly_sets: WeeklySetRow[];
  learning_records: LearningRecordRow[];
  daily_completions: DailyCompletionRow[];
  sentence_records: SentenceRecordRow[];
  banned_words: string[];
};
const FILE = path.join(process.cwd(), ".local-data", "db.json");
let queue: Promise<unknown> = Promise.resolve();

async function load(): Promise<LocalData> {
  let d: Partial<LocalData> = {};
  try {
    d = JSON.parse(await readFile(FILE, "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
  // 예전 파일에 없는 칸은 기본값으로
  return {
    students: (d.students ?? []).map((s) => ({
      ...s,
      diagnosis: s.diagnosis ?? null,
      rediagnosis_allowed: s.rediagnosis_allowed ?? false,
      scenes_seen: s.scenes_seen ?? {},
      graduated: s.graduated ?? false,
    })),
    weekly_sets: d.weekly_sets ?? [],
    learning_records: d.learning_records ?? [],
    daily_completions: d.daily_completions ?? [],
    sentence_records: d.sentence_records ?? [],
    banned_words: d.banned_words ?? [],
  };
}

async function save(data: LocalData) {
  await mkdir(path.dirname(FILE), { recursive: true });
  const tmp = FILE + ".tmp";
  await writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  await rename(tmp, FILE);
}

/** 읽기-수정-쓰기를 한 번에 하나씩만 (동시에 두 요청이 와도 파일이 꼬이지 않게) */
function mutate<T>(fn: (d: LocalData) => T): Promise<T> {
  const run = queue.then(async () => {
    const d = await load();
    const result = fn(d);
    await save(d);
    return result;
  });
  queue = run.catch(() => {});
  return run;
}

// 학습 데이터는 data/seed/*.json 을 읽기만 함 (교사 수정 기능은 대시보드 단계에서)
const seedCache = new Map<string, unknown[]>();
async function seed<T>(name: "vocab" | "stage2" | "stage3"): Promise<T[]> {
  if (!seedCache.has(name)) {
    const file = path.join(process.cwd(), "data", "seed", `${name}.json`);
    try {
      seedCache.set(name, JSON.parse(await readFile(file, "utf8")));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return []; // 아직 seed:build 전
      throw e;
    }
  }
  return seedCache.get(name) as T[];
}
/** 개발용 저장소에서 교사가 데이터를 고치면 data/seed/*.json 에 바로 씀
 *  (주의: npm run seed:build 를 다시 하면 엑셀 내용으로 덮어써짐) */
async function writeSeed<T extends { grade: number; no: number }>(
  name: "vocab" | "stage2" | "stage3",
  change: (rows: T[]) => T[],
) {
  const run = seedQueue.then(async () => {
    const rows = change([...(await seed<T>(name))]);
    rows.sort((a, b) => a.grade - b.grade || a.no - b.no);
    const file = path.join(process.cwd(), "data", "seed", `${name}.json`);
    await writeFile(file + ".tmp", JSON.stringify(rows, null, 1), "utf8");
    await rename(file + ".tmp", file);
    seedCache.set(name, rows);
  });
  seedQueue = run.catch(() => {});
  await run;
}
let seedQueue: Promise<unknown> = Promise.resolve();
function patchRow<T extends { grade: number; no: number }>(grade: number, no: number, patch: Partial<T>) {
  return (rows: T[]) => rows.map((r) => (r.grade === grade && r.no === no ? { ...r, ...patch } : r));
}
function upsertRows<T extends { grade: number; no: number }>(incoming: T[]) {
  return (rows: T[]) => {
    const key = (r: T) => `${r.grade}-${r.no}`;
    const map = new Map(rows.map((r) => [key(r), r]));
    for (const r of incoming) map.set(key(r), { ...map.get(key(r)), ...r });
    return [...map.values()];
  };
}
const since = (at: string | undefined, q: RecordQuery) => !q.since || (at ?? "") >= q.since;

const byGrade = <T extends { grade: number; no: number }>(rows: T[], g: number) =>
  rows.filter((r) => r.grade === g).sort((a, b) => a.no - b.no);
const countBy = (rows: { grade: number }[]) => GRADES.map((g) => rows.filter((r) => r.grade === g).length);

const localStore: Store = {
  kind: "local",
  async listRecords(q = {}) {
    return (await load()).learning_records.filter(
      (r) => (!q.studentId || r.student_id === q.studentId) && since(r.created_at, q),
    );
  },
  async listCompletions(q = {}) {
    const s = q.since?.slice(0, 10);
    return (await load()).daily_completions.filter(
      (c) => (!q.studentId || c.student_id === q.studentId) && (!s || c.day >= s),
    );
  },
  async listAllWeeklySets(studentId) {
    return (await load()).weekly_sets
      .filter((w) => !studentId || w.student_id === studentId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
  },
  async getSentenceRecord(weeklySetId) {
    return (await load()).sentence_records.find((s) => s.weekly_set_id === weeklySetId) ?? null;
  },
  async saveSentenceRecord(row) {
    await mutate((d) => {
      const old = d.sentence_records.find((s) => s.weekly_set_id === row.weekly_set_id);
      if (old) Object.assign(old, row);
      else d.sentence_records.push({ ...row, id: randomUUID(), created_at: new Date().toISOString() });
    });
  },
  async listSentenceRecords(q = {}) {
    return (await load()).sentence_records
      .filter((s) => (!q.studentId || s.student_id === q.studentId) && since(s.created_at, q))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
  async listBannedWords() {
    return [...(await load()).banned_words].sort();
  },
  async addBannedWord(word) {
    await mutate((d) => {
      if (!d.banned_words.includes(word)) d.banned_words.push(word);
    });
  },
  async removeBannedWord(word) {
    await mutate((d) => {
      d.banned_words = d.banned_words.filter((w) => w !== word);
    });
  },
  updateVocab: (g, n, patch) => writeSeed<VocabRow>("vocab", patchRow<VocabRow>(g, n, patch)),
  updateStage2: (g, n, patch) => writeSeed<Stage2Row>("stage2", patchRow<Stage2Row>(g, n, patch)),
  updateStage3: (g, n, patch) => writeSeed<Stage3Row>("stage3", patchRow<Stage3Row>(g, n, patch)),
  async upsertContent(vocab, stage3) {
    await writeSeed<VocabRow>("vocab", upsertRows(vocab));
    await writeSeed<Stage3Row>("stage3", upsertRows(stage3));
  },
  async resetStudents() {
    await mutate((d) => {
      d.students = [];
      d.weekly_sets = [];
      d.learning_records = [];
      d.daily_completions = [];
      d.sentence_records = [];
    });
  },
  listVocab: async (g) => byGrade(await seed<VocabRow>("vocab"), g),
  listStage2: async (g) => byGrade(await seed<Stage2Row>("stage2"), g),
  listStage3: async (g) => byGrade(await seed<Stage3Row>("stage3"), g),
  async contentSummary() {
    const s3 = await seed<Stage3Row>("stage3");
    return {
      vocab: countBy(await seed("vocab")),
      stage2: countBy(await seed("stage2")),
      stage3: countBy(s3),
      stage3Reviewed: s3.filter((q) => q.reviewed).length,
    };
  },
  async latestWeeklySet(studentId) {
    const sets = (await load()).weekly_sets.filter((w) => w.student_id === studentId);
    return sets.sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null;
  },
  async listWeeklySets(studentId, grade) {
    return (await load()).weekly_sets
      .filter((w) => w.student_id === studentId && w.grade === grade)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
  },
  createWeeklySet(row) {
    return mutate((d) => {
      const full: WeeklySetRow = {
        ...row,
        id: randomUUID(),
        next_stage: 1,
        last_done_date: null,
        created_at: new Date().toISOString(),
        completed_at: null,
      };
      d.weekly_sets.push(full);
      return full;
    });
  },
  advanceWeeklySet(id, fromStage, day) {
    return mutate((d) => {
      const w = d.weekly_sets.find((x) => x.id === id);
      if (!w || w.next_stage !== fromStage) return false;
      w.next_stage = fromStage + 1;
      w.last_done_date = day;
      if (w.next_stage >= 6) w.completed_at = new Date().toISOString();
      return true;
    });
  },
  async setWeeklySetDay(id, day) {
    await mutate((d) => {
      const w = d.weekly_sets.find((x) => x.id === id);
      if (w) w.last_done_date = day;
    });
  },
  async addLearningRecord(rec) {
    await mutate((d) => {
      const dup = d.learning_records.some(
        (r) => r.weekly_set_id === rec.weekly_set_id && r.stage === rec.stage && r.no === rec.no,
      );
      if (!dup) d.learning_records.push({ ...rec, created_at: new Date().toISOString() });
    });
  },
  async listLearningRecords(weeklySetId, stage) {
    return (await load()).learning_records.filter((r) => r.weekly_set_id === weeklySetId && r.stage === stage);
  },
  async addDailyCompletion(row) {
    await mutate((d) => {
      // 같은 날·같은 단계면 새 결과로 바꿈
      d.daily_completions = d.daily_completions.filter(
        (c) => !(c.student_id === row.student_id && c.day === row.day && c.stage === row.stage),
      );
      d.daily_completions.push(row);
    });
  },
  async getDailyCompletion(studentId, day, stage) {
    return (
      (await load()).daily_completions.find((c) => c.student_id === studentId && c.day === day && c.stage === stage) ??
      null
    );
  },
  async getStudent(id) {
    return (await load()).students.find((s) => s.id === id) ?? null;
  },
  async getStudentByNumber(number) {
    return (await load()).students.find((s) => s.number === number) ?? null;
  },
  async listStudents() {
    return [...(await load()).students].sort((a, b) => a.number - b.number);
  },
  addStudent(number, nickname) {
    return mutate((d) => {
      if (d.students.some((s) => s.number === number)) throw new DuplicateError();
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
      d.students.push(row);
      return row;
    });
  },
  updateStudent(id, patch, opts) {
    return mutate((d) => {
      const s = d.students.find((x) => x.id === id);
      if (!s || (opts?.onlyIfNoPin && s.pin_hash)) return false;
      Object.assign(s, patch);
      return true;
    });
  },
};
