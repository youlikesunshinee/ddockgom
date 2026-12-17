// 엑셀 → 앱 데이터 (data/seed/*.json) 만들기
//   npm run seed:build
// 1) 어휘·2단계 문제를 읽고 자동 점검
// 2) 3단계 빈칸 문제를 만들어 저장 (못 만든 것은 목록으로 알려 줌)
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { readStage2, readVocab, checkStage2, checkVocab } from "./read-excel.mjs";
import { makeStage3, makeStage3Manual } from "./stage3.mjs";

const VOCAB_XLSX = "data/초등학생 학년별 어휘 1200 수정본.xlsx";
const STAGE2_XLSX = "data/2단계 문제 1-6학년 수정본.xlsx";
const MANUAL = "data/stage3-manual.json";

const vocab = await readVocab(VOCAB_XLSX);
const stage2 = await readStage2(STAGE2_XLSX);

const problems = [...checkVocab(vocab), ...checkStage2(stage2, vocab)];
if (problems.length) {
  console.error("❌ 엑셀 점검에서 문제가 나왔습니다:\n" + problems.map((p) => " - " + p).join("\n"));
  process.exit(1);
}

let manual = {};
try {
  manual = JSON.parse(await readFile(MANUAL, "utf8"));
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}

const stage3 = [];
const missing = [];
for (const v of vocab) {
  const key = `${v.grade}-${v.no}`;
  const q = manual[key]?.surface ? makeStage3Manual(v, manual[key]) : makeStage3(v, vocab);
  if (q) stage3.push(q);
  else missing.push(`${key}\t${v.pos}\t${v.word}\t${v.example}`);
}

await mkdir("data/seed", { recursive: true });
const write = (name, data) => writeFile(`data/seed/${name}.json`, JSON.stringify(data, null, 1) + "\n", "utf8");
await write("vocab", vocab);
// 앱에는 어휘·정답 글자 칸이 따로 필요 없음 (번호와 정답 번호로 충분)
await write(
  "stage2",
  stage2.map((q) => {
    const rest = { ...q };
    delete rest.word;
    delete rest.answer;
    return rest;
  }),
);
await write("stage3", stage3);

const byMethod = {};
for (const q of stage3) byMethod[q.method] = (byMethod[q.method] || 0) + 1;
console.log(`✅ 어휘 ${vocab.length}개, 2단계 ${stage2.length}문제, 3단계 ${stage3.length}문제`);
console.log("   3단계 만든 방법:", Object.entries(byMethod).map(([k, n]) => `${k} ${n}`).join(", "));
if (missing.length) {
  console.log(`⚠️ 3단계를 자동으로 못 만든 단어 ${missing.length}개 → ${MANUAL} 에 직접 써 주세요:`);
  console.log(missing.join("\n"));
  process.exitCode = 2;
}
