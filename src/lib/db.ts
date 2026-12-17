import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Supabase 연결 (서버 전용). 화면·동작 코드는 이것 대신 store.ts 의 store() 를 씁니다.
// 비밀 키는 환경변수에만 둡니다 (PRD 11장).
let client: SupabaseClient | null = null;

export function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_URL 과 SUPABASE_SECRET_KEY 를 .env.local 에 넣어 주세요.");
  }
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
