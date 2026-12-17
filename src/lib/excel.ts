import "server-only";
import ExcelJS from "exceljs";
// 엑셀 → 시드 만들기 스크립트와 같은 점검·3단계 생성 규칙을 그대로 씁니다
import { checkVocab } from "../../scripts/read-excel.mjs";
import { makeStage3 } from "../../scripts/stage3.mjs";
import { store, type Stage3Row, type VocabRow } from "./store";
import { pct, rate } from "./stats";

const cellText = (v: unknown): string => {
  if (v == null) return "";
  if (typeof v === "object") {
    if ("richText" in v) return (v as { richText: { text: string }[] }).richText.map((r) => r.text).join("");
    if ("text" in v) return String((v as { text: unknown }).text);
    if ("result" in v) return String((v as { result: unknown }).result ?? "");
  }
  return String(v);
};

/** 어휘 엑셀(학년별 시트 6개: 번호·범주·어휘·품사·뜻·예문) 읽기 */
export async function readVocabXlsx(buf: ArrayBuffer): Promise<VocabRow[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const vocab: VocabRow[] = [];
  for (let g = 1; g <= 6; g++) {
    const ws = wb.getWorksheet(`${g}학년`);
    if (!ws) throw new Error(`'${g}학년' 시트가 없습니다.`);
    let header: string[] | null = null;
    ws.eachRow({ includeEmpty: false }, (row) => {
      const vals = (row.values as unknown[]).slice(1).map((v) => cellText(v).normalize("NFC").trim());
      if (!header) {
        header = vals;
        return;
      }
      const r = Object.fromEntries(header.map((h, i) => [h, vals[i] ?? ""]));
      vocab.push({
        grade: g,
        no: Number(r["번호"]),
        category: r["범주"],
        word: r["어휘"],
        pos: r["품사"],
        meaning: r["뜻"],
        example: r["예문"],
      });
    });
  }
  return vocab;
}

export type UploadResult = { problems: string[]; changed: number; warnings: string[] };

/**
 * 어휘 엑셀 올리기 (PRD 6.9): 자동 점검 → 바뀐 줄만 저장, 예문·단어가 바뀐 줄은 3단계 빈칸을 새로 만듦.
 * 점검에 걸리면 아무것도 저장하지 않습니다.
 */
export async function applyVocabUpload(buf: ArrayBuffer): Promise<UploadResult> {
  const next = await readVocabXlsx(buf);
  const problems: string[] = checkVocab(next);
  if (problems.length) return { problems: problems.slice(0, 50), changed: 0, warnings: [] };

  const st = store();
  const changedVocab: VocabRow[] = [];
  const stage3: Stage3Row[] = [];
  const warnings: string[] = [];
  for (let g = 1; g <= 6; g++) {
    const old = new Map((await st.listVocab(g)).map((v) => [v.no, v]));
    const rows = next.filter((v) => v.grade === g);
    for (const v of rows) {
      const o = old.get(v.no);
      const same =
        o && o.word === v.word && o.pos === v.pos && o.meaning === v.meaning && o.example === v.example && o.category === v.category;
      if (same) continue;
      changedVocab.push(v);
      if (o && o.word !== v.word) warnings.push(`${g}학년 ${v.no}번 단어가 '${o.word}' → '${v.word}'로 바뀌었어요. 2단계 문제도 '학습 내용 고치기'에서 고쳐 주세요.`);
      if (!o || o.word !== v.word || o.example !== v.example || o.pos !== v.pos) {
        const q = makeStage3(v, rows) as Omit<Stage3Row, "reviewed"> | null;
        if (q) stage3.push({ ...q, reviewed: false });
        else warnings.push(`${g}학년 ${v.no}번 '${v.word}': 3단계 빈칸을 자동으로 못 만들었어요. 예문에 단어를 그대로 넣거나 '학습 내용 고치기'에서 직접 고쳐 주세요.`);
      }
    }
  }
  if (changedVocab.length) await st.upsertContent(changedVocab, stage3);
  return { problems: [], changed: changedVocab.length, warnings: warnings.slice(0, 50) };
}

/** 기록 내려받기: 학생 현황 / 학습 기록 / 문장 기록 / 많이 틀린 단어 (PRD 6.9) */
export async function buildExport(): Promise<Buffer> {
  const st = store();
  const [students, recs, comps, sentences] = await Promise.all([
    st.listStudents(),
    st.listRecords(),
    st.listCompletions(),
    st.listSentenceRecords(),
  ]);
  const byId = new Map(students.map((s) => [s.id, s]));
  const words = new Map<string, string>();
  for (let g = 1; g <= 6; g++) for (const v of await st.listVocab(g)) words.set(`${g}-${v.no}`, v.word);
  const kst = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "");

  const wb = new ExcelJS.Workbook();
  const sheet = (name: string, cols: [string, number][]) => {
    const ws = wb.addWorksheet(name);
    ws.columns = cols.map(([header, width]) => ({ header, width }));
    ws.getRow(1).font = { bold: true };
    ws.views = [{ state: "frozen", ySplit: 1 }];
    return ws;
  };

  const s1 = sheet("학생 현황", [
    ["번호", 6], ["별명", 14], ["학년", 6], ["주", 6], ["졸업", 6], ["누적 정답률", 12], ["마친 단계 수", 12], ["진단 결과", 30],
  ]);
  for (const s of students) {
    const mine = recs.filter((r) => r.student_id === s.id);
    s1.addRow([
      s.number, s.nickname, s.current_grade ?? "", s.current_week, s.graduated ? "O" : "",
      pct(rate(mine)), comps.filter((c) => c.student_id === s.id).length,
      s.diagnosis ? `${[1, 2, 3, 4, 5, 6].map((g) => `${g}학년 ${s.diagnosis!.scores[g] ?? 0}/5`).join(", ")} → ${s.diagnosis.assigned}학년` : "",
    ]);
  }

  const s2 = sheet("날짜별 활동", [["날짜", 12], ["번호", 6], ["별명", 14], ["단계", 6], ["맞힘", 6], ["문제 수", 8]]);
  for (const c of [...comps].sort((a, b) => a.day.localeCompare(b.day))) {
    const s = byId.get(c.student_id);
    s2.addRow([c.day, s?.number, s?.nickname, c.stage, c.correct ?? "", c.total ?? ""]);
  }

  const s3 = sheet("문제 기록", [["시각", 20], ["번호", 6], ["별명", 14], ["학년", 6], ["단어", 16], ["단계", 6], ["첫 시도 정답", 12]]);
  for (const r of recs) {
    const s = byId.get(r.student_id);
    s3.addRow([kst(r.created_at), s?.number, s?.nickname, r.grade, words.get(`${r.grade}-${r.no}`) ?? r.no, r.stage, r.first_try_correct ? "O" : "X"]);
  }

  const s4 = sheet("문장 기록", [["시각", 20], ["번호", 6], ["별명", 14], ["단어", 18], ["시도", 6], ["문장", 50], ["통과", 6], ["확인 필요", 10]]);
  for (const r of sentences) {
    const s = byId.get(r.student_id);
    r.attempts.forEach((a, i) =>
      s4.addRow([kst(a.at), s?.number, s?.nickname, r.words.map((w) => w.word).join(", "), i + 1, a.text, a.passed ? "O" : "", a.flagged ? "⚠" : ""]),
    );
  }

  const count = new Map<string, number>();
  for (const r of recs) if (!r.first_try_correct) count.set(`${r.grade}-${r.no}`, (count.get(`${r.grade}-${r.no}`) ?? 0) + 1);
  const s5 = sheet("많이 틀린 단어", [["학년", 6], ["단어", 18], ["틀린 횟수", 10]]);
  for (const [k, n] of [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 100))
    s5.addRow([Number(k.split("-")[0]), words.get(k) ?? k, n]);

  return Buffer.from(await wb.xlsx.writeBuffer());
}
