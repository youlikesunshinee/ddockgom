"use client";

import { useActionState, useState } from "react";
import { resetYear, uploadVocab, type UploadState } from "@/app/actions/manage";
import { SubmitButton } from "@/app/today/parts";

export function UploadForm() {
  const [state, action] = useActionState<UploadState, FormData>(uploadVocab, null);
  return (
    <form action={action}>
      <div className="flex flex-wrap items-center gap-3">
        <input type="file" name="file" accept=".xlsx" required className="max-w-full" aria-label="어휘 엑셀 파일" />
        <SubmitButton className="btn">올리고 점검하기</SubmitButton>
      </div>
      {state && (
        <div className="mt-4 rounded-xl bg-paper px-4 py-3" role="status">
          {state.error ? (
            <p className="text-danger">{state.error}</p>
          ) : state.problems.length ? (
            <>
              <p className="font-bold text-danger">점검에서 {state.problems.length}가지 문제가 나와 저장하지 않았어요.</p>
              <ul className="mt-2 list-disc pl-5 text-sm">
                {state.problems.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <p className="font-bold text-coat">
                {state.changed ? `바뀐 ${state.changed}줄을 저장했어요.` : "바뀐 줄이 없어요. 지금 내용과 같습니다."}
              </p>
              {state.warnings.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-sm">
                  {state.warnings.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}
    </form>
  );
}

export function ResetYearForm() {
  const [msg, action] = useActionState(resetYear, null);
  const [checked, setChecked] = useState(false);
  const [typed, setTyped] = useState("");
  if (msg === "ok") return <p className="font-bold text-coat">새 학년도 준비가 끝났어요. 현황판에서 학생을 새로 등록하세요.</p>;
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm("정말 모든 학생과 기록을 지울까요? 되돌릴 수 없습니다.")) e.preventDefault();
      }}
      className="flex flex-col gap-3"
    >
      <label className="flex items-center gap-2">
        <input type="checkbox" name="confirm1" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="size-5" />
        기록을 내려받았고, 모든 학생과 기록이 지워진다는 것을 압니다.
      </label>
      <label className="flex flex-wrap items-center gap-2">
        확인을 위해 <b>새 학년도</b> 라고 써 주세요:
        <input name="confirm2" value={typed} onChange={(e) => setTyped(e.target.value)} className="field max-w-48" aria-label="확인 문구" />
      </label>
      {msg && <p className="text-danger">{msg}</p>}
      <div>
        <SubmitButton className="btn bg-danger" disabled={!checked || typed.trim() !== "새 학년도"}>
          모두 지우고 새 학년도 시작
        </SubmitButton>
      </div>
    </form>
  );
}
