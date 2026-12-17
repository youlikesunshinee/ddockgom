"use server";

import { revalidatePath } from "next/cache";
import { requireTeacher } from "@/lib/auth";
import { applyVocabUpload, type UploadResult } from "@/lib/excel";
import { store } from "@/lib/store";

export type UploadState = (UploadResult & { error?: string }) | null;

/** 어휘 엑셀 올리기 */
export async function uploadVocab(_prev: UploadState, form: FormData): Promise<UploadState> {
  await requireTeacher();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "엑셀 파일을 골라 주세요.", problems: [], changed: 0, warnings: [] };
  if (!file.name.endsWith(".xlsx")) return { error: ".xlsx 파일만 올릴 수 있어요.", problems: [], changed: 0, warnings: [] };
  try {
    const r = await applyVocabUpload(await file.arrayBuffer());
    revalidatePath("/teacher", "layout");
    return r;
  } catch (e) {
    return { error: `파일을 읽지 못했어요: ${(e as Error).message}`, problems: [], changed: 0, warnings: [] };
  }
}

/** 새 학년도 시작: 학생과 학생 기록을 모두 지움 (학습 내용·금지어는 남김). 두 번 확인 */
export async function resetYear(_prev: string | null, form: FormData): Promise<string | null> {
  await requireTeacher();
  if (form.get("confirm1") !== "on" || String(form.get("confirm2") ?? "").trim() !== "새 학년도")
    return "두 가지 확인을 모두 해 주세요.";
  await store().resetStudents();
  revalidatePath("/teacher", "layout");
  return "ok";
}
