import "server-only";
import { todayKST } from "./learning";
import { store, type LearningRecordRow, type VocabRow } from "./store";

// 교사 현황판 계산 (PRD 6.9)

export const PERIODS = { week: "이번 주", month: "이번 달", term: "이번 학기", all: "전체" } as const;
export type Period = keyof typeof PERIODS;
export const asPeriod = (v: unknown): Period => (typeof v === "string" && v in PERIODS ? (v as Period) : "week");

/** 기간 시작 (한국 날짜 YYYY-MM-DD). 학기: 3월 1일 / 8월 1일 */
export function periodStart(p: Period, today = todayKST()): string | null {
  const [y, m, d] = today.split("-").map(Number);
  const iso = (dt: Date) => dt.toISOString().slice(0, 10);
  if (p === "all") return null;
  if (p === "month") return `${y}-${String(m).padStart(2, "0")}-01`;
  if (p === "term") {
    if (m >= 3 && m < 8) return `${y}-03-01`;
    return m >= 8 ? `${y}-08-01` : `${y - 1}-08-01`;
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = (dt.getUTCDay() + 6) % 7; // 월요일 = 0
  dt.setUTCDate(dt.getUTCDate() - dow);
  return iso(dt);
}

/** 한국 날짜 → 그날 0시(한국)의 ISO 시각 */
export const kstMidnightISO = (day: string) => new Date(`${day}T00:00:00+09:00`).toISOString();

export const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

export const rate = (recs: LearningRecordRow[]) =>
  recs.length ? recs.filter((r) => r.first_try_correct).length / recs.length : null;

export const pct = (v: number | null) => (v === null ? "-" : `${Math.round(v * 100)}%`);

/** 많이 틀린 단어 (첫 시도에 틀린 횟수) */
export async function topWrong(recs: LearningRecordRow[], n: number) {
  const count = new Map<string, { grade: number; no: number; n: number }>();
  for (const r of recs) {
    if (r.first_try_correct) continue;
    const k = `${r.grade}-${r.no}`;
    const c = count.get(k) ?? { grade: r.grade, no: r.no, n: 0 };
    c.n++;
    count.set(k, c);
  }
  const top = [...count.values()].sort((a, b) => b.n - a.n).slice(0, n);
  const vocab = new Map<number, VocabRow[]>();
  for (const g of new Set(top.map((t) => t.grade))) vocab.set(g, await store().listVocab(g));
  return top.map((t) => ({ ...t, word: vocab.get(t.grade)?.find((v) => v.no === t.no)?.word ?? `${t.grade}-${t.no}` }));
}

/** 마지막 활동 날짜 (마친 단계 기준, 없으면 null) */
export async function lastActiveDays() {
  const comps = await store().listCompletions();
  const last = new Map<string, string>();
  for (const c of comps) if ((last.get(c.student_id) ?? "") < c.day) last.set(c.student_id, c.day);
  return last;
}
