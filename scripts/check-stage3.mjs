// 3단계 빈칸 문제 점검 (npm run seed:check) — 기계적으로 확인할 수 있는 것을 확인하고, 사람이 볼 표본을 보여 줍니다.
import { readFile } from "node:fs/promises";

const s3 = JSON.parse(await readFile("data/seed/stage3.json", "utf8"));
const vocab = JSON.parse(await readFile("data/seed/vocab.json", "utf8"));
const vmap = new Map(vocab.map((v) => [`${v.grade}-${v.no}`, v]));
const BLANK = "{{빈칸}}";
const problems = [];
for (const q of s3) {
  const k = `${q.grade}-${q.no}`;
  if (!q.blanked.includes(BLANK)) problems.push(`${k}: 빈칸이 없음`);
  if (new Set(q.options).size !== 4) problems.push(`${k}: 보기 4개가 서로 다르지 않음 ${q.options}`);
  if (q.options[q.answer_index - 1] !== q.answer_form) problems.push(`${k}: 정답 번호 오류`);
  for (const o of q.options) if (o !== q.answer_form && q.blanked.includes(o)) problems.push(`${k}: 오답 '${o}'가 문장에 보임`);
  if (q.blanked.replaceAll(BLANK, q.answer_form) !== vmap.get(k).example) problems.push(`${k}: 빈칸을 채워도 원래 예문이 아님`);
}
console.log(problems.length ? problems.join("\n") : "✅ 기계 점검 통과 (빈칸·보기 4개·정답 번호·원문 복원)");

const show = (q) => `${q.grade}-${q.no} ${q.blanked.replaceAll(BLANK, "(    )")}  ▶ ${q.options.map((o, i) => (i + 1 === q.answer_index ? `[${o}]` : o)).join(" / ")}`;
const arg = process.argv[2];
if (arg) {
  const list = s3.filter((q) => q.method === arg);
  const n = Number(process.argv[3] || list.length);
  const step = Math.max(1, Math.floor(list.length / n));
  console.log(`\n--- ${arg} (${list.length}개 중 ${Math.min(n, list.length)}개)`);
  for (let i = 0; i < list.length && i / step < n; i += step) console.log(show(list[i]));
}
