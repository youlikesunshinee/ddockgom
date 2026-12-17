import { NextResponse } from "next/server";
import { sessionKeyReady } from "@/lib/session";
import { store } from "@/lib/store";

// 배포 사이트 상태 점검: 설정이 있는지(값은 안 보여 줌)와 저장소 읽기가 되는지만 알려 줌
export const dynamic = "force-dynamic";

export async function GET() {
  const has = (k: string) => Boolean(process.env[k]);
  const out: Record<string, unknown> = {
    SESSION_SECRET: has("SESSION_SECRET") ? `있음 (${process.env.SESSION_SECRET!.length >= 32 ? "32자 이상" : "32자보다 짧음"})` : "없음",
    TEACHER_PASSWORD: has("TEACHER_PASSWORD") ? "있음" : "없음",
    GEMINI_API_KEY: has("GEMINI_API_KEY") ? "있음" : "없음",
    KV_REST_API_URL: has("KV_REST_API_URL") ? "있음" : "없음",
    REDIS_URL: has("REDIS_URL") ? "있음" : "없음",
    SUPABASE_URL: has("SUPABASE_URL") ? "있음" : "없음",
  };
  out.login_key = sessionKeyReady() ? "ok" : "없음 (로그인 안 됨)";
  try {
    const s = store();
    out.store = s.kind;
    out.students = (await s.listStudents()).length;
    out.vocab_g1 = (await s.listVocab(1)).length;
    out.read = "ok";
  } catch (e) {
    out.read = `오류: ${(e as Error).message}`;
  }
  return NextResponse.json(out);
}
