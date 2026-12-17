// 엑셀 → 자바스크립트 데이터 (어휘 1,200개, 2단계 문제 1,200개)
// build-seed.mjs 에서 불러 씁니다.
import ExcelJS from "exceljs";

const cellText = (v) => {
  if (v == null) return "";
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((r) => r.text).join("");
    if ("text" in v) return String(v.text);
    if ("result" in v) return String(v.result ?? "");
  }
  return String(v);
};

async function readSheets(file) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const out = {};
  wb.eachSheet((ws) => {
    const rows = [];
    let header = null;
    ws.eachRow({ includeEmpty: false }, (row) => {
      const vals = row.values.slice(1).map((v) => cellText(v).trim());
      if (!header) header = vals;
      else rows.push(Object.fromEntries(header.map((h, i) => [h, vals[i] ?? ""])));
    });
    out[ws.name] = rows;
  });
  return out;
}

export async function readVocab(file) {
  const sheets = await readSheets(file);
  const vocab = [];
  for (let g = 1; g <= 6; g++) {
    const rows = sheets[`${g}학년`];
    if (!rows) throw new Error(`어휘 파일에 '${g}학년' 시트가 없습니다.`);
    for (const r of rows) {
      vocab.push({
        grade: g,
        no: Number(r["번호"]),
        category: r["범주"],
        word: r["어휘"],
        pos: r["품사"],
        meaning: r["뜻"],
        example: r["예문"],
      });
    }
  }
  return vocab;
}

export async function readStage2(file) {
  const sheets = await readSheets(file);
  const qs = [];
  for (let g = 1; g <= 6; g++) {
    const rows = sheets[`${g}학년`];
    if (!rows) throw new Error(`2단계 파일에 '${g}학년' 시트가 없습니다.`);
    for (const r of rows) {
      qs.push({
        grade: g,
        no: Number(r["번호"]),
        word: r["어휘"],
        qtype: r["문제 유형"],
        question: r["문제"],
        options: [r["보기1"], r["보기2"], r["보기3"], r["보기4"]],
        answer_index: Number(r["정답 번호"]),
        answer: r["정답"],
        hint1: r["힌트1 (생활 장면)"],
        hint2: r["힌트2 (단서)"],
        explanation: r["해설"],
      });
    }
  }
  return qs;
}

/** 업로드 때 자동 점검 (PRD 6.9) — 문제 목록을 돌려줍니다. 비어 있으면 통과. */
export function checkVocab(vocab) {
  const problems = [];
  for (let g = 1; g <= 6; g++) {
    const rows = vocab.filter((v) => v.grade === g);
    if (rows.length !== 200) problems.push(`${g}학년 어휘가 ${rows.length}개입니다 (200개여야 함).`);
    const seen = new Map();
    for (const v of rows) {
      for (const k of ["category", "word", "pos", "meaning", "example"])
        if (!v[k]) problems.push(`${g}학년 ${v.no}번: '${k}' 칸이 비어 있습니다.`);
      if (!Number.isInteger(v.no) || v.no < 1 || v.no > 200) problems.push(`${g}학년: 번호 '${v.no}'가 이상합니다.`);
      if (seen.has(v.word)) problems.push(`${g}학년: '${v.word}'가 ${seen.get(v.word)}번과 ${v.no}번에 겹칩니다.`);
      seen.set(v.word, v.no);
    }
  }
  return problems;
}

export function checkStage2(qs, vocab) {
  const problems = [];
  const key = (g, n) => `${g}-${n}`;
  const vmap = new Map(vocab.map((v) => [key(v.grade, v.no), v]));
  for (const q of qs) {
    const at = `2단계 ${q.grade}학년 ${q.no}번`;
    const v = vmap.get(key(q.grade, q.no));
    if (!v) problems.push(`${at}: 어휘 파일에 같은 번호가 없습니다.`);
    else if (v.word !== q.word) problems.push(`${at}: 어휘가 다릅니다 ('${q.word}' / 어휘 파일 '${v.word}').`);
    if (!(q.answer_index >= 1 && q.answer_index <= 4)) problems.push(`${at}: 정답 번호가 1~4가 아닙니다.`);
    else if (q.options[q.answer_index - 1] !== q.answer) problems.push(`${at}: 정답 번호의 보기와 정답 칸이 다릅니다.`);
    if (q.options.some((o) => !o)) problems.push(`${at}: 빈 보기가 있습니다.`);
    if (new Set(q.options).size < 4) problems.push(`${at}: 겹치는 보기가 있습니다.`);
    for (const k of ["question", "hint1", "hint2", "explanation"]) if (!q[k]) problems.push(`${at}: '${k}' 칸이 비어 있습니다.`);
  }
  return problems;
}
