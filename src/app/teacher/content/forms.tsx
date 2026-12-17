"use client";

import { useActionState } from "react";
import { saveStage2, saveStage3, saveVocab, type SaveMsg } from "@/app/actions/content";
import type { Stage2Row, Stage3Row, VocabRow } from "@/lib/store";
import { SubmitButton } from "@/app/today/parts";

function Msg({ m }: { m: SaveMsg }) {
  if (!m) return null;
  return <p className={`mt-2 ${m.error ? "text-danger" : "text-coat"}`} role="status">{m.error ?? m.ok}</p>;
}

const Keys = ({ grade, no }: { grade: number; no: number }) => (
  <>
    <input type="hidden" name="grade" value={grade} />
    <input type="hidden" name="no" value={no} />
  </>
);

function Field({ label, name, value, rows = 1 }: { label: string; name: string; value: string; rows?: number }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-bold text-ink-soft">{label}</span>
      {rows > 1 ? (
        <textarea name={name} defaultValue={value} rows={rows} className="field resize-y text-base" />
      ) : (
        <input name={name} defaultValue={value} className="field text-base" />
      )}
    </label>
  );
}

function Options({ options, answer }: { options: string[]; answer: number }) {
  return (
    <fieldset className="grid gap-2 sm:grid-cols-2">
      <legend className="mb-1 text-sm font-bold text-ink-soft">보기 (정답에 ● 표시)</legend>
      {options.map((o, i) => (
        <label key={i} className="flex items-center gap-2">
          <input type="radio" name="answer" value={i + 1} defaultChecked={answer === i + 1} className="size-5" aria-label={`${i + 1}번 정답`} />
          <input name={`o${i + 1}`} defaultValue={o} className="field text-base" aria-label={`보기 ${i + 1}`} />
        </label>
      ))}
    </fieldset>
  );
}

export function VocabForm({ v }: { v: VocabRow }) {
  const [m, action] = useActionState(saveVocab, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <Keys grade={v.grade} no={v.no} />
      <Field label="뜻" name="meaning" value={v.meaning} />
      <Field label="예문" name="example" value={v.example} rows={2} />
      <div>
        <SubmitButton className="btn min-h-0 px-5 py-2">뜻·예문 저장</SubmitButton>
        <Msg m={m} />
      </div>
    </form>
  );
}

export function Stage2Form({ q }: { q: Stage2Row }) {
  const [m, action] = useActionState(saveStage2, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <Keys grade={q.grade} no={q.no} />
      <Field label="문제" name="question" value={q.question} rows={2} />
      <Options options={q.options} answer={q.answer_index} />
      <Field label="힌트1 (생활 장면)" name="hint1" value={q.hint1} rows={2} />
      <Field label="힌트2 (단서)" name="hint2" value={q.hint2} rows={2} />
      <Field label="해설" name="explanation" value={q.explanation} rows={2} />
      <div>
        <SubmitButton className="btn min-h-0 px-5 py-2">2단계 저장</SubmitButton>
        <Msg m={m} />
      </div>
    </form>
  );
}

export function Stage3Form({ q }: { q: Stage3Row }) {
  const [m, action] = useActionState(saveStage3, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <Keys grade={q.grade} no={q.no} />
      <Field label="빈칸 문장 ({{빈칸}} 자리에 보기가 들어감)" name="blanked" value={q.blanked} rows={2} />
      <Options options={q.options} answer={q.answer_index} />
      <label className="flex items-center gap-2">
        <input type="checkbox" name="reviewed" defaultChecked={q.reviewed} className="size-5" />
        검토 완료
      </label>
      <div>
        <SubmitButton className="btn min-h-0 px-5 py-2">3단계 저장</SubmitButton>
        <Msg m={m} />
      </div>
    </form>
  );
}
