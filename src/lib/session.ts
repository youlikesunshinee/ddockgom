import "server-only";
import { createHash } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

// 학생: 탭이 고정이라 로그인을 1년 유지 (PRD 6.1)
// 교사: 공용 PC에서도 쓸 수 있어 12시간만 유지
export const STUDENT_COOKIE = "dd_student";
export const TEACHER_COOKIE = "dd_teacher";

const STUDENT_MAX_AGE = 60 * 60 * 24 * 365;
const TEACHER_MAX_AGE = 60 * 60 * 12;

type StudentSession = { role: "student"; sid: string; v: number };
type TeacherSession = { role: "teacher" };

function key() {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) return new TextEncoder().encode(secret);
  // SESSION_SECRET 을 안 넣었으면: 저장소 연결 비밀값(남에게 안 보이는 값)에서 열쇠를 만들어 씀
  const base = process.env.REDIS_URL || process.env.KV_REST_API_TOKEN || process.env.SUPABASE_SECRET_KEY;
  if (base) return new Uint8Array(createHash("sha256").update(`ddockgom-session:${base}`).digest());
  throw new Error("SESSION_SECRET 환경변수(32자 이상)가 필요해요.");
}

/** 점검용: 로그인 열쇠를 만들 수 있는지 */
export function sessionKeyReady() {
  try {
    key();
    return true;
  } catch {
    return false;
  }
}

async function sign(payload: StudentSession | TeacherSession, maxAge: number) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + maxAge)
    .sign(key());
}

async function verify(token: string | undefined) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    return payload as unknown as StudentSession | TeacherSession;
  } catch {
    return null;
  }
}

const cookieBase = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export async function setStudentSession(sid: string, v: number) {
  const token = await sign({ role: "student", sid, v }, STUDENT_MAX_AGE);
  (await cookies()).set(STUDENT_COOKIE, token, { ...cookieBase, maxAge: STUDENT_MAX_AGE });
}

export async function readStudentSession() {
  const s = await verify((await cookies()).get(STUDENT_COOKIE)?.value);
  return s && s.role === "student" ? s : null;
}

export async function clearStudentSession() {
  (await cookies()).delete(STUDENT_COOKIE);
}

export async function setTeacherSession() {
  const token = await sign({ role: "teacher" }, TEACHER_MAX_AGE);
  (await cookies()).set(TEACHER_COOKIE, token, { ...cookieBase, maxAge: TEACHER_MAX_AGE });
}

export async function isTeacher() {
  const s = await verify((await cookies()).get(TEACHER_COOKIE)?.value);
  return Boolean(s && s.role === "teacher");
}

export async function clearTeacherSession() {
  (await cookies()).delete(TEACHER_COOKIE);
}
