import "server-only";
import type { CurrentStudent } from "./auth";
import { store, type DailyCompletionRow, type VocabRow, type WeeklySetRow } from "./store";

// ─────────────────────────────────────────────────────────────
// 한 주 묶음과 "오늘 할 일" (PRD 5.1, 6.4, 6.5)
//  - 한 주 = 단어 8개, 하루에 한 단계씩 1 → 2 → 3 → 4 → 5
//  - 날짜가 아니라 "내가 마친 단계" 기준 (결석해도 이어서)
// ─────────────────────────────────────────────────────────────

export const WORDS_PER_WEEK = 8;
export const WEEKS_PER_GRADE = 25;
const IDIOM_POS = new Set(["관용 표현", "속담", "사자성어"]);
export const isIdiom = (pos: string) => IDIOM_POS.has(pos);

/** 한국 날짜 YYYY-MM-DD */
export function todayKST(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

// 같은 값이면 늘 같은 순서가 나오는 섞기 (다시 들어와도 보기 순서가 그대로)
function seededRandom(seedText: string) {
  let h = 2166136261;
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(arr: T[], rand: () => number = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * 이번 주 단어 8개 뽑기: 아직 안 배운 단어 중 랜덤.
 * 속담류는 한 주에 최대 2개. 다만 학년 끝까지 다 배울 수 있도록 남은 주에 고르게 나눕니다.
 */
export function pickWeekWords(vocab: VocabRow[], learned: Set<number>, rand: () => number = Math.random) {
  const remain = vocab.filter((v) => !learned.has(v.no));
  if (remain.length === 0) return null;
  const idioms = shuffle(remain.filter((v) => isIdiom(v.pos)), rand);
  const normal = shuffle(remain.filter((v) => !isIdiom(v.pos)), rand);
  const weeksLeft = Math.ceil(remain.length / WORDS_PER_WEEK);
  // 이번 주에 꼭 넣어야 하는 수(뒤에 몰리지 않게) ~ 넣을 수 있는 최대 수
  const min = Math.max(0, idioms.length - 2 * (weeksLeft - 1), WORDS_PER_WEEK - normal.length);
  const max = Math.min(2, idioms.length, WORDS_PER_WEEK);
  const want = Math.round((WORDS_PER_WEEK * idioms.length) / remain.length);
  const k = Math.min(Math.max(want, min), Math.max(max, min));
  const chosen = [...idioms.slice(0, k), ...normal.slice(0, WORDS_PER_WEEK - k)];
  return shuffle(chosen, rand).map((v) => v.no);
}

/** 특별 장면 (PRD 7.4): 13주 반만 로봇 / 승급 감사 / 새 학년 다시 로봇 */
export type Scene = "half" | "thanks" | "again";

export type Today =
  | { kind: "noGrade" }
  | {
      kind: "doneToday";
      set: WeeklySetRow;
      stage: number;
      completion: DailyCompletionRow | null;
      /** 오늘 승급(또는 6학년 졸업)해서 감사 장면을 보여 줄 학년 */
      thanksGrade: number | null;
    }
  | { kind: "stage"; set: WeeklySetRow; stage: number; scene: Scene | null };

/** 오늘 이 학생이 할 일. 필요하면 새 주 묶음을 만듭니다. */
export async function getToday(me: CurrentStudent): Promise<Today> {
  const grade = me.currentGrade;
  if (!grade) return { kind: "noGrade" };
  const st = store();
  const day = todayKST();
  const seen = me.scenesSeen;

  let set = await st.latestWeeklySet(me.id);

  if (set && set.last_done_date === day) {
    const stage = set.next_stage - 1;
    // 오늘 마친 묶음의 학년보다 지금 학년이 높으면 = 오늘 승급
    const promoted = set.grade !== grade || (me.graduated && set.grade === 6 && stage === 5);
    const thanksGrade = promoted && !seen[`thanks_g${set.grade}`] ? set.grade : null;
    return { kind: "doneToday", set, stage, completion: await st.getDailyCompletion(me.id, day, stage), thanksGrade };
  }
  if (set && set.grade !== grade) set = null; // 학년이 바뀌었으면 새 묶음부터
  if (!set || set.next_stage >= 6) set = await startNewWeek(me.id, grade);

  let scene: Scene | null = null;
  if (set.next_stage === 1 && !set.is_review_week) {
    if (set.week_no === 1 && seen[`promoted_to_g${grade}`] && !seen[`again_g${grade}`]) scene = "again";
    else if (set.week_no >= 13 && !seen[`half_g${grade}`]) scene = "half";
  }
  return { kind: "stage", set, stage: set.next_stage, scene };
}

async function startNewWeek(studentId: string, grade: number) {
  const st = store();
  const sets = await st.listWeeklySets(studentId, grade);
  const regular = sets.filter((s) => !s.is_review_week);
  const learned = new Set(regular.flatMap((s) => s.word_nos));
  const words = pickWeekWords(await st.listVocab(grade), learned);
  if (words) {
    const week_no = regular.length + 1;
    const set = await st.createWeeklySet({ student_id: studentId, grade, week_no, word_nos: words, is_review_week: false });
    await st.updateStudent(studentId, { current_week: week_no });
    return set;
  }
  // 200개를 다 배웠는데 아직 승급 전 → 많이 틀린 단어 8개로 복습 주간 (PRD 6.8)
  const review = await mostWrongWords(studentId, grade, WORDS_PER_WEEK);
  return st.createWeeklySet({
    student_id: studentId,
    grade,
    week_no: regular.length,
    word_nos: review,
    is_review_week: true,
  });
}

/** 그 학년에서 첫 시도에 많이 틀린 단어부터 n개 (모자라면 정답률 낮은 순으로 채움) */
export async function mostWrongWords(studentId: string, grade: number, n: number) {
  const st = store();
  const [recs, vocab] = await Promise.all([st.listRecords({ studentId }), st.listVocab(grade)]);
  const wrong = new Map<number, number>();
  const right = new Map<number, number>();
  for (const r of recs) {
    if (r.grade !== grade) continue;
    const m = r.first_try_correct ? right : wrong;
    m.set(r.no, (m.get(r.no) ?? 0) + 1);
  }
  return shuffle(vocab.map((v) => v.no))
    .sort((a, b) => (wrong.get(b) ?? 0) - (wrong.get(a) ?? 0) || (right.get(a) ?? 0) - (right.get(b) ?? 0))
    .slice(0, n);
}

/** 최근 정답률: 그 학년 마지막 4주 묶음의 2·3·5단계 첫 시도 정답률 (PRD 6.8) */
export async function recentAccuracy(studentId: string, grade: number) {
  const st = store();
  const sets = (await st.listWeeklySets(studentId, grade)).slice(-4);
  const ids = new Set(sets.map((s) => s.id));
  const recs = (await st.listRecords({ studentId })).filter((r) => ids.has(r.weekly_set_id));
  if (recs.length === 0) return null;
  return recs.filter((r) => r.first_try_correct).length / recs.length;
}

export const PROMOTE_AT = 0.8;

/**
 * 한 주(5단계)를 마친 뒤 승급 판정. 200개를 다 배웠거나 복습 주간을 마쳤을 때만.
 * 80% 이상이면 다음 학년(6학년이면 졸업), 아니면 다음 주에 복습 주간이 만들어집니다.
 */
export async function judgeAfterWeek(me: CurrentStudent, set: WeeklySetRow) {
  if (me.graduated) return null;
  const st = store();
  if (!set.is_review_week) {
    const learned = new Set(
      (await st.listWeeklySets(me.id, set.grade)).filter((s) => !s.is_review_week).flatMap((s) => s.word_nos),
    );
    if (learned.size < (await st.listVocab(set.grade)).length) return null;
  }
  const acc = (await recentAccuracy(me.id, set.grade)) ?? 0;
  if (acc < PROMOTE_AT) return "review" as const;
  if (set.grade < 6) {
    await st.updateStudent(me.id, {
      current_grade: set.grade + 1,
      current_week: 0,
      scenes_seen: { ...me.scenesSeen, [`promoted_to_g${set.grade + 1}`]: true },
    });
    return "promoted" as const;
  }
  await st.updateStudent(me.id, { graduated: true });
  return "graduated" as const;
}

/** 5단계 복습 단어: 이번 주 2·3단계에서 첫 시도에 틀린 횟수가 많은 단어부터 최대 5개 (PRD 6.7) */
export async function reviewNos(set: WeeklySetRow) {
  const st = store();
  const recs = [...(await st.listLearningRecords(set.id, 2)), ...(await st.listLearningRecords(set.id, 3))];
  const count = new Map<number, number>();
  for (const r of recs) if (!r.first_try_correct) count.set(r.no, (count.get(r.no) ?? 0) + 1);
  return [...count.entries()]
    .sort((a, b) => b[1] - a[1] || set.word_nos.indexOf(a[0]) - set.word_nos.indexOf(b[0]))
    .slice(0, 5)
    .map(([no]) => no);
}

// ── 화면에 보낼 문제 ──────────────────────────────────────────

export type Card = { no: number; word: string; pos: string; category: string; meaning: string; example: string };

/** 2·3단계 공통 문제 모양. answer 는 options 안의 위치(0~3) */
export type QuizItem = {
  no: number;
  word: string;
  /** 2단계: 질문 글 / 3단계: {{빈칸}} 이 들어 있는 문장 */
  prompt: string;
  label: string;
  options: string[];
  answer: number;
  hint1: string;
  hint2: string;
  explanation: string;
};

export async function buildCards(set: WeeklySetRow): Promise<Card[]> {
  const vocab = await store().listVocab(set.grade);
  const byNo = new Map(vocab.map((v) => [v.no, v]));
  return set.word_nos.flatMap((no) => {
    const v = byNo.get(no);
    return v ? [{ no, word: v.word, pos: v.pos, category: v.category, meaning: v.meaning, example: v.example }] : [];
  });
}

function shuffleOptions(options: string[], answerIndex1: number, seed: string) {
  const order = shuffle([0, 1, 2, 3], seededRandom(seed));
  return { options: order.map((i) => options[i]), answer: order.indexOf(answerIndex1 - 1) };
}

export async function buildStage2(set: WeeklySetRow): Promise<QuizItem[]> {
  const st = store();
  const [vocab, qs] = await Promise.all([st.listVocab(set.grade), st.listStage2(set.grade)]);
  const words = new Map(vocab.map((v) => [v.no, v.word]));
  const byNo = new Map(qs.map((q) => [q.no, q]));
  return set.word_nos.flatMap((no) => {
    const q = byNo.get(no);
    if (!q) return [];
    return [
      {
        no,
        word: words.get(no) ?? "",
        prompt: q.question,
        label: q.qtype,
        ...shuffleOptions(q.options, q.answer_index, `${set.id}:2:${no}`),
        hint1: q.hint1,
        hint2: q.hint2,
        explanation: q.explanation,
      },
    ];
  });
}

/** 5단계: 3단계에서 틀린 단어는 빈칸 문제로, 아니면 2단계 문제로 다시 (PRD 6.7 💡) */
export async function buildStage5(set: WeeklySetRow, nos: number[]): Promise<QuizItem[]> {
  const st = store();
  const [s2, s3, wrong3] = await Promise.all([buildStage2(set), buildStage3(set), st.listLearningRecords(set.id, 3)]);
  const missed3 = new Set(wrong3.filter((r) => !r.first_try_correct).map((r) => r.no));
  return nos.flatMap((no) => {
    const item = (missed3.has(no) ? s3 : s2).find((q) => q.no === no) ?? s2.find((q) => q.no === no);
    return item ? [{ ...item, label: `되찾기 · ${item.label}` }] : [];
  });
}

/** 4단계 단어 2개: 이번 주 단어 중 앱이 정함 (속담류는 1개까지, PRD 6.6). 같은 묶음이면 늘 같은 2개 */
export async function stage4Words(set: WeeklySetRow): Promise<VocabRow[]> {
  const vocab = await store().listVocab(set.grade);
  const mine = set.word_nos.flatMap((no) => vocab.filter((v) => v.no === no));
  const order = shuffle(mine, seededRandom(`${set.id}:4`));
  const first = order[0];
  const second = order.find((v) => v !== first && !(isIdiom(first.pos) && isIdiom(v.pos)));
  return second ? [first, second] : [first];
}

export async function buildStage3(set: WeeklySetRow): Promise<QuizItem[]> {
  const st = store();
  const [vocab, qs] = await Promise.all([st.listVocab(set.grade), st.listStage3(set.grade)]);
  const vmap = new Map(vocab.map((v) => [v.no, v]));
  const byNo = new Map(qs.map((q) => [q.no, q]));
  return set.word_nos.flatMap((no) => {
    const q = byNo.get(no);
    const v = vmap.get(no);
    if (!q || !v) return [];
    const first = q.answer_form[0];
    return [
      {
        no,
        word: v.word,
        prompt: q.blanked,
        label: "빈칸 추리",
        ...shuffleOptions(q.options, q.answer_index, `${set.id}:3:${no}`),
        // 3단계는 엑셀에 힌트가 없어서 뜻·첫 글자로 만듭니다
        hint1: `빈칸에 들어갈 말의 뜻 → ${v.meaning}`,
        hint2: `첫 글자가 '${first}'인 말이야. 빈칸 앞뒤 말과 이어서 읽어 봐!`,
        explanation: `${v.word}: ${v.meaning}`,
      },
    ];
  });
}
