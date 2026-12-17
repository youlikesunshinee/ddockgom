"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { DuplicateError, store, type StudentRow } from "@/lib/store";
import { clearStudentSession, setStudentSession } from "@/lib/session";

/** 나가기 (한 기기를 여러 명이 쓰거나 다른 탐정으로 들어갈 때) */
export async function logoutStudent() {
  await clearStudentSession();
  redirect("/");
}

export type LoginState = {
  step: "login" | "setPin";
  number?: string;
  nickname?: string;
  error?: string;
};

const MAX_FAILS = 5;
const LOCK_MINUTES = 5;

// 눈에 안 보이는 글자(복사·자판이 끼워 넣는 것)는 빼고 비교·저장
const normalize = (s: string) =>
  s.normalize("NFC").replace(/[​-‍⁠-⁤﻿]/g, "").trim().replace(/\s+/g, " ");
const isPin = (s: string) => /^\d{4}$/.test(s);
/** 별명 비교용: 태블릿 자판이 첫 글자를 대문자로 바꾸거나 띄어쓰기가 달라도 같은 별명으로 봄 (Youn = youn = you n) */
const sameNick = (a: string, b: string) => {
  const k = (s: string) => normalize(s).replace(/\s+/g, "").toLowerCase();
  return k(a) === k(b);
};

type Found =
  | { kind: "bad"; error: string }
  | { kind: "new"; number: number; nickname: string } // 아직 없는 번호 → 처음 등록
  | { kind: "taken" } // 번호는 있는데 별명이 다름
  | { kind: "ok"; row: StudentRow };

/** 번호·별명 확인. 없는 번호면 새로 등록할 수 있음 */
async function findStudent(numberRaw: string, nicknameRaw: string): Promise<Found> {
  const number = Number(numberRaw);
  const nickname = normalize(nicknameRaw);
  if (!Number.isInteger(number) || number < 1 || number > 99) return { kind: "bad", error: "번호는 1~99 사이 숫자로 써요." };
  if (!nickname || nickname.length > 20) return { kind: "bad", error: "별명은 1~20자로 써요." };
  const row = await store().getStudentByNumber(number);
  if (!row) return { kind: "new", number, nickname };
  if (!sameNick(row.nickname, nickname)) return { kind: "taken" };
  return { kind: "ok", row };
}

const TAKEN = "이 번호는 다른 별명으로 이미 등록되어 있어요. 처음 쓴 별명이 기억나지 않으면 선생님께 물어봐요.";

/** 처음 온 학생: 번호·별명·비밀번호로 바로 등록하고 로그인 */
async function register(number: number, nickname: string, pin: string, keep: { number: string; nickname: string }): Promise<LoginState> {
  let s: StudentRow;
  try {
    s = await store().addStudent(number, nickname);
  } catch (e) {
    if (e instanceof DuplicateError) return { step: "login", ...keep, error: TAKEN };
    throw e;
  }
  await store().updateStudent(s.id, { pin_hash: await bcrypt.hash(pin, 10) });
  await setStudentSession(s.id, s.session_version);
  redirect("/");
}

// 로그인 폼 하나가 두 단계를 오갑니다: mode=login → (비번 없음) → mode=setPin
export async function studentAuth(prev: LoginState, form: FormData): Promise<LoginState> {
  return form.get("mode") === "setPin" ? setNewPin(prev, form) : loginStudent(prev, form);
}

async function loginStudent(_prev: LoginState, form: FormData): Promise<LoginState> {
  const number = String(form.get("number") ?? "");
  const nickname = String(form.get("nickname") ?? "");
  const pin = String(form.get("pin") ?? "");
  const keep = { number, nickname };

  const f = await findStudent(number, nickname);
  if (f.kind === "bad") return { step: "login", ...keep, error: f.error };
  if (f.kind === "taken") return { step: "login", ...keep, error: TAKEN };
  if (f.kind === "new") {
    // 처음 온 번호: 비밀번호까지 썼으면 바로 등록, 안 썼으면 비밀번호 정하기 화면
    if (!pin) return { step: "setPin", ...keep };
    if (!isPin(pin)) return { step: "login", ...keep, error: "비밀번호는 숫자 4개로 정해요." };
    return register(f.number, f.nickname, pin, keep);
  }
  const s = f.row;

  // 첫 로그인(또는 선생님이 초기화) → 새 비밀번호 정하기
  if (!s.pin_hash) return { step: "setPin", ...keep };

  if (s.locked_until && new Date(s.locked_until) > new Date()) {
    const mins = Math.ceil((new Date(s.locked_until).getTime() - Date.now()) / 60000);
    return { step: "login", ...keep, error: `여러 번 틀려서 잠깐 쉬어요. ${mins}분 뒤에 다시 해 봐요.` };
  }

  if (!isPin(pin) || !(await bcrypt.compare(pin, s.pin_hash))) {
    const fails = s.failed_attempts + 1;
    const lock = fails >= MAX_FAILS;
    await store().updateStudent(s.id, {
      failed_attempts: lock ? 0 : fails,
      locked_until: lock ? new Date(Date.now() + LOCK_MINUTES * 60000).toISOString() : null,
    });
    return {
      step: "login",
      ...keep,
      error: lock
        ? `여러 번 틀려서 ${LOCK_MINUTES}분 동안 쉬어요. 비밀번호가 기억나지 않으면 선생님께 말해요.`
        : "비밀번호가 맞지 않아요. 다시 해 볼까요?",
    };
  }

  await store().updateStudent(s.id, { failed_attempts: 0, locked_until: null });
  await setStudentSession(s.id, s.session_version);
  redirect("/");
}

async function setNewPin(_prev: LoginState, form: FormData): Promise<LoginState> {
  const number = String(form.get("number") ?? "");
  const nickname = String(form.get("nickname") ?? "");
  const pin = String(form.get("pin") ?? "");
  const pin2 = String(form.get("pin2") ?? "");
  const keep = { number, nickname };

  if (!isPin(pin)) return { step: "setPin", ...keep, error: "숫자 4개로 정해 주세요." };
  if (pin !== pin2) return { step: "setPin", ...keep, error: "두 번 쓴 비밀번호가 달라요. 다시 써 볼까요?" };

  const f = await findStudent(number, nickname);
  if (f.kind === "bad") return { step: "login", ...keep, error: f.error };
  if (f.kind === "taken") return { step: "login", ...keep, error: TAKEN };
  if (f.kind === "new") return register(f.number, f.nickname, pin, keep);
  const s = f.row;
  if (s.pin_hash) return { step: "login", ...keep, error: "이미 비밀번호가 있어요. 그 비밀번호로 들어와요." };

  const hash = await bcrypt.hash(pin, 10);
  const changed = await store().updateStudent(
    s.id,
    { pin_hash: hash, failed_attempts: 0, locked_until: null },
    { onlyIfNoPin: true },
  );
  if (!changed) return { step: "login", ...keep, error: "이미 비밀번호가 있어요. 그 비밀번호로 들어와요." };

  await setStudentSession(s.id, s.session_version);
  redirect("/");
}
