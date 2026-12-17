"use server";

import { revalidatePath } from "next/cache";
import { requireTeacher } from "@/lib/auth";
import { store } from "@/lib/store";

export type SaveMsg = { ok?: string; error?: string } | null;

const BLANK = "{{빈칸}}";
const txt = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").normalize("NFC").trim().slice(0, max);
const key = (f: FormData) => {
  const grade = Number(f.get("grade"));
  const no = Number(f.get("no"));
  if (!(grade >= 1 && grade <= 6 && no >= 1 && no <= 200)) throw new Error("잘못된 번호");
  return { grade, no };
};
const done = (msg: string): SaveMsg => {
  revalidatePath("/teacher", "layout");
  return { ok: msg };
};

export async function saveVocab(_p: SaveMsg, f: FormData): Promise<SaveMsg> {
  await requireTeacher();
  const { grade, no } = key(f);
  const meaning = txt(f, "meaning");
  const example = txt(f, "example");
  if (!meaning || !example) return { error: "뜻과 예문을 모두 써 주세요." };
  await store().updateVocab(grade, no, { meaning, example });
  return done("뜻·예문을 저장했어요. (예문을 바꿨다면 3단계 빈칸 문장도 맞춰 고쳐 주세요)");
}

export async function saveStage2(_p: SaveMsg, f: FormData): Promise<SaveMsg> {
  await requireTeacher();
  const { grade, no } = key(f);
  const options = [1, 2, 3, 4].map((i) => txt(f, `o${i}`, 100));
  const answer_index = Number(f.get("answer"));
  const patch = {
    question: txt(f, "question"),
    options,
    answer_index,
    hint1: txt(f, "hint1"),
    hint2: txt(f, "hint2"),
    explanation: txt(f, "explanation"),
  };
  if (Object.values(patch).some((v) => v === "") || options.some((o) => !o)) return { error: "빈칸 없이 모두 써 주세요." };
  if (new Set(options).size < 4) return { error: "보기 4개가 서로 달라야 해요." };
  if (!(answer_index >= 1 && answer_index <= 4)) return { error: "정답 번호를 골라 주세요." };
  await store().updateStage2(grade, no, patch);
  return done("2단계 문제를 저장했어요.");
}

export async function saveStage3(_p: SaveMsg, f: FormData): Promise<SaveMsg> {
  await requireTeacher();
  const { grade, no } = key(f);
  const blanked = txt(f, "blanked");
  const options = [1, 2, 3, 4].map((i) => txt(f, `o${i}`, 60));
  const answer_index = Number(f.get("answer"));
  if (!blanked.includes(BLANK)) return { error: `문장에 ${BLANK} 자리를 꼭 넣어 주세요.` };
  if (options.some((o) => !o) || new Set(options).size < 4) return { error: "보기 4개를 서로 다르게 모두 써 주세요." };
  if (!(answer_index >= 1 && answer_index <= 4)) return { error: "정답 번호를 골라 주세요." };
  await store().updateStage3(grade, no, {
    blanked,
    options,
    answer_index,
    answer_form: options[answer_index - 1],
    method: "직접",
    reviewed: f.get("reviewed") === "on",
  });
  return done("3단계 빈칸 문제를 저장했어요.");
}

/** 목록에서 바로 "검토 완료" 표시만 */
export async function markReviewed(f: FormData) {
  await requireTeacher();
  const { grade, no } = key(f);
  await store().updateStage3(grade, no, { reviewed: f.get("reviewed") === "1" });
  revalidatePath("/teacher", "layout");
}
