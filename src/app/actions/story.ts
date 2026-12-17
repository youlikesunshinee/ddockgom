"use server";

import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { store } from "@/lib/store";

/** 시작 이야기를 다 봤음 → 탐정 실력 확인(진단)으로. 학년이 이미 있으면 오늘의 활동으로 */
export async function finishStory() {
  const me = await requireStudent();
  await store().updateStudent(me.id, { story_seen: true });
  redirect(me.currentGrade ? "/today" : "/check");
}
