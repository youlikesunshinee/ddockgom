"use server";

import { requireStudent } from "@/lib/auth";
import { getFeedback, sentenceDone } from "@/lib/feedback";
import { stage4Words, todayKST } from "@/lib/learning";
import { store, type SentenceAttempt } from "@/lib/store";

export type SentenceState = { attempts: SentenceAttempt[]; done: boolean };

/** 4단계 문장 내기 → 피드백 받기 (PRD 6.6) */
export async function submitSentence(setId: string, rawText: string): Promise<SentenceState> {
  const me = await requireStudent();
  const st = store();
  const set = await st.latestWeeklySet(me.id);
  if (!set || set.id !== setId || set.next_stage !== 4 || set.last_done_date === todayKST())
    throw new Error("지금은 문장 만들기 차례가 아니에요.");

  const text = rawText.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, 200);
  if (text.length < 2) throw new Error("문장을 써 주세요.");

  const words = await stage4Words(set);
  const old = await st.getSentenceRecord(set.id);
  const attempts = old?.attempts ?? [];
  if (sentenceDone(attempts)) return { attempts, done: true };

  const fb = await getFeedback(text, words, attempts.length + 1, await st.listBannedWords());
  const next: SentenceAttempt[] = [...attempts, { text, ...fb, at: new Date().toISOString() }];
  await st.saveSentenceRecord({
    student_id: me.id,
    weekly_set_id: set.id,
    words: words.map((w) => ({ grade: w.grade, no: w.no, word: w.word })),
    attempts: next,
    flagged: next.some((a) => a.flagged),
    used_fallback: next.some((a) => a.fallback),
  });
  return { attempts: next, done: sentenceDone(next) };
}
