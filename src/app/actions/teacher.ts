"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DuplicateError, store } from "@/lib/store";
import { requireTeacher } from "@/lib/auth";
import { clearTeacherSession, setTeacherSession } from "@/lib/session";

export type FormMsg = { error?: string; ok?: string; values?: { number: string; nickname: string } };

const sha = (s: string) => createHash("sha256").update(s, "utf8").digest();

export async function loginTeacher(_prev: FormMsg, form: FormData): Promise<FormMsg> {
  const expected = process.env.TEACHER_PASSWORD;
  if (!expected)
    return { error: "교사 비밀번호가 아직 없어요. 버셀 Settings → Environment Variables 에 TEACHER_PASSWORD 를 넣고 다시 배포해 주세요." };
  const given = String(form.get("password") ?? "");
  // 비교 시간이 같도록 해시끼리 비교
  if (!timingSafeEqual(sha(given), sha(expected))) {
    await new Promise((r) => setTimeout(r, 800)); // 연속 대입을 느리게
    return { error: "비밀번호가 맞지 않습니다." };
  }
  await setTeacherSession();
  redirect("/teacher");
}

export async function logoutTeacher() {
  await clearTeacherSession();
  redirect("/teacher/login");
}

export async function addStudent(_prev: FormMsg, form: FormData): Promise<FormMsg> {
  await requireTeacher();
  // 실패하면 입력한 값을 돌려줘서 폼에 그대로 남깁니다
  const values = { number: String(form.get("number") ?? ""), nickname: String(form.get("nickname") ?? "") };
  const number = Number(values.number);
  const nickname = values.nickname.normalize("NFC").trim().replace(/\s+/g, " ");
  if (!Number.isInteger(number) || number < 1 || number > 99)
    return { error: "번호는 1~99 사이 숫자로 써 주세요.", values };
  if (!nickname || nickname.length > 20) return { error: "별명은 1~20자로 써 주세요.", values };

  try {
    await store().addStudent(number, nickname);
  } catch (e) {
    if (e instanceof DuplicateError) return { error: `${number}번 학생이 이미 있습니다.`, values };
    throw e;
  }
  revalidatePath("/teacher", "layout");
  return { ok: `${number}번 ${nickname} 학생을 등록했습니다.` };
}

// 학년 직접 정하기 (진단 평가가 생기기 전 임시. 진단 뒤에도 선생님이 바로잡을 때 사용)
export async function setGrade(form: FormData) {
  await requireTeacher();
  const id = String(form.get("id") ?? "");
  const grade = Number(form.get("grade"));
  if (!Number.isInteger(grade) || grade < 1 || grade > 6) return;
  if (!(await store().getStudent(id))) return;
  await store().updateStudent(id, { current_grade: grade });
  revalidatePath("/teacher", "layout");
}

// 다시 진단 허락: 학생이 다음에 들어오면 탐정 실력 확인을 한 번 더 (PRD 6.3)
export async function allowRediagnosis(form: FormData) {
  await requireTeacher();
  const id = String(form.get("id") ?? "");
  if (!(await store().getStudent(id))) return;
  await store().updateStudent(id, { rediagnosis_allowed: true });
  revalidatePath("/teacher", "layout");
}

// 금지어 (PRD 4장: AI 피드백 전에 먼저 거름)
export async function addBanned(form: FormData) {
  await requireTeacher();
  const w = String(form.get("word") ?? "").normalize("NFC").trim();
  if (w.length < 1 || w.length > 20) return;
  await store().addBannedWord(w);
  revalidatePath("/teacher/banned");
}
export async function removeBanned(form: FormData) {
  await requireTeacher();
  await store().removeBannedWord(String(form.get("word") ?? ""));
  revalidatePath("/teacher/banned");
}

// 별명 바꾸기: 학생이 처음 쓴 별명이 기억나지 않거나 잘못 등록됐을 때
export async function renameStudent(form: FormData) {
  await requireTeacher();
  const id = String(form.get("id") ?? "");
  const nickname = String(form.get("nickname") ?? "")
    .normalize("NFC")
    .replace(/[​-‍⁠-⁤﻿]/g, "")
    .trim()
    .replace(/\s+/g, " ");
  if (!nickname || nickname.length > 20) return;
  if (!(await store().getStudent(id))) return;
  await store().updateStudent(id, { nickname, failed_attempts: 0, locked_until: null });
  revalidatePath("/teacher", "layout");
}

// 비밀번호 초기화:비번을 지우고 session_version 을 올려 그 탭의 로그인도 끊습니다 (PRD 6.1)
export async function resetPin(form: FormData) {
  await requireTeacher();
  const id = String(form.get("id") ?? "");
  const s = await store().getStudent(id);
  if (!s) return;
  await store().updateStudent(id, {
    pin_hash: null,
    session_version: s.session_version + 1,
    failed_attempts: 0,
    locked_until: null,
  });
  revalidatePath("/teacher", "layout");
}
