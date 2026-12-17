// data/seed/*.json → Supabase 표에 올리기 (Supabase 연결 뒤 한 번)
//   npm run seed:upload
// 같은 학년·번호가 있으면 덮어씁니다 (upsert). 학생 기록은 건드리지 않습니다.
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("❌ .env.local 에 SUPABASE_URL 과 SUPABASE_SECRET_KEY 를 먼저 넣어 주세요.");
  process.exit(1);
}
const sb = createClient(url, key, { auth: { persistSession: false } });
const load = async (n) => JSON.parse(await readFile(`data/seed/${n}.json`, "utf8"));

async function upsert(table, rows) {
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await sb.from(table).upsert(rows.slice(i, i + 200), { onConflict: "grade,no" });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
  console.log(`✅ ${table}: ${rows.length}행`);
}

await upsert("vocab", await load("vocab")); // 2·3단계가 어휘를 참조하므로 먼저
await upsert("stage2_questions", await load("stage2"));
await upsert("stage3_blanks", await load("stage3"));
