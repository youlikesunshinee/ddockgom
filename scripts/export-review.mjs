// 3단계 빈칸 검토용 엑셀 만들기
//   npm run review:export -- "저장할 경로.xlsx"
import { readFile } from "node:fs/promises";
import ExcelJS from "exceljs";

const out = process.argv[2] || "data/3단계 빈칸 검토용.xlsx";
const vocab = JSON.parse(await readFile("data/seed/vocab.json", "utf8"));
const s3 = JSON.parse(await readFile("data/seed/stage3.json", "utf8"));
const s3map = new Map(s3.map((q) => [`${q.grade}-${q.no}`, q]));

const wb = new ExcelJS.Workbook();
const guide = wb.addWorksheet("안내");
guide.columns = [{ width: 110 }];
[
  "3단계 빈칸 문제 검토용 (똑똑아침말)",
  "",
  "· 예문 속 단어를 빈칸 (    ) 으로 바꾸고, 보기 4개(정답 1 + 오답 3)를 만들었습니다. 앱에서는 보기 순서를 섞어 보여 줍니다.",
  "· 확인할 것: ① 오답 중에 정답처럼 말이 되는 것이 없는지  ② 오답이 너무 엉뚱하지 않은지  ③ 빈칸 위치가 자연스러운지",
  "· '확인' 칸에 O 또는 X 를 쓰고, X 이면 '고칠 내용'에 바꿀 오답(또는 의견)을 적어 주세요.",
  "· '만든 방법': 원형·받침 맞춤 = 예문 그대로 + 뒤 조사(은/는 등)와 받침이 맞는 단어만 / 원형 = 예문 그대로",
  "              자동·하다 = '-하다' 낱말의 같은 모양 / 자동·어미 = 같은 끝(-고, -게, -기 …) / 직접 = 사람이 직접 씀",
  "· 노란 줄 = 자동으로 모양을 맞춘 문제(더 꼼꼼히 봐 주세요)",
].forEach((t, i) => {
  const r = guide.addRow([t]);
  if (i === 0) r.font = { bold: true, size: 14 };
});

for (let g = 1; g <= 6; g++) {
  const ws = wb.addWorksheet(`${g}학년`, { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = [
    { header: "번호", key: "no", width: 6 },
    { header: "범주", key: "category", width: 12 },
    { header: "어휘", key: "word", width: 14 },
    { header: "품사", key: "pos", width: 8 },
    { header: "빈칸 문장", key: "blanked", width: 48 },
    { header: "정답", key: "answer", width: 14 },
    { header: "오답1", key: "w1", width: 14 },
    { header: "오답2", key: "w2", width: 14 },
    { header: "오답3", key: "w3", width: 14 },
    { header: "만든 방법", key: "method", width: 13 },
    { header: "확인(O/X)", key: "ok", width: 9 },
    { header: "고칠 내용", key: "fix", width: 30 },
  ];
  const head = ws.getRow(1);
  head.font = { bold: true };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8EEF7" } };
  for (const v of vocab.filter((x) => x.grade === g)) {
    const q = s3map.get(`${g}-${v.no}`);
    const wrong = q.options.filter((_, i) => i + 1 !== q.answer_index);
    const row = ws.addRow({
      no: v.no,
      category: v.category,
      word: v.word,
      pos: v.pos,
      blanked: q.blanked.replaceAll("{{빈칸}}", "(      )"),
      answer: q.answer_form,
      w1: wrong[0],
      w2: wrong[1],
      w3: wrong[2],
      method: q.method,
      ok: "",
      fix: "",
    });
    row.alignment = { vertical: "middle", wrapText: true };
    row.getCell("answer").font = { bold: true, color: { argb: "FF2F5D9E" } };
    if (q.method.startsWith("자동")) {
      row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF5CC" } };
    }
  }
  ws.autoFilter = { from: "A1", to: "L1" };
}

await wb.xlsx.writeFile(out);
console.log(`✅ 검토용 엑셀: ${out}`);
