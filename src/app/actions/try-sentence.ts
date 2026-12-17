"use server";

import { requireTeacher } from "@/lib/auth";
import { getFeedback, type Feedback } from "@/lib/feedback";
import { store } from "@/lib/store";

/** 선생님 연습용 4단계: 학생 기록에는 남기지 않고 똑곰이·별햄이 조언만 돌려줌 */
export async function trySentence(grade: number, nos: number[], rawText: string, attempt: number): Promise<Feedback> {
  await requireTeacher();
  const st = store();
  const vocab = await st.listVocab(Math.min(6, Math.max(1, Math.trunc(grade) || 1)));
  const words = nos.slice(0, 2).flatMap((no) => vocab.filter((v) => v.no === no));
  if (words.length === 0) throw new Error("단어를 골라 주세요.");
  const text = rawText.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, 200);
  if (text.length < 2) throw new Error("문장을 써 주세요.");
  return getFeedback(text, words, Math.min(3, Math.max(1, Math.trunc(attempt) || 1)), await st.listBannedWords());
}
