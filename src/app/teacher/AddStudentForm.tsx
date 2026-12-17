"use client";

import { useActionState, useEffect, useRef } from "react";
import { addStudent, type FormMsg } from "@/app/actions/teacher";

export default function AddStudentForm() {
  const [state, action, pending] = useActionState<FormMsg, FormData>(addStudent, {});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      formRef.current?.querySelector<HTMLInputElement>("input[name=number]")?.focus();
    }
  }, [state]);

  return (
    <form ref={formRef} action={action} className="flex flex-wrap items-end gap-3">
      <label className="flex w-28 flex-col gap-1">
        <span className="font-bold">번호</span>
        <input
          name="number"
          className="field"
          inputMode="numeric"
          maxLength={2}
          required
          defaultValue={state.values?.number}
        />
      </label>
      <label className="flex min-w-48 flex-1 flex-col gap-1">
        <span className="font-bold">별명</span>
        <input name="nickname" className="field" maxLength={20} required defaultValue={state.values?.nickname} />
      </label>
      <button className="btn" disabled={pending}>
        {pending ? "등록 중…" : "등록"}
      </button>
      {state.error && <p className="w-full text-danger">{state.error}</p>}
      {state.ok && <p className="w-full text-coat">{state.ok}</p>}
    </form>
  );
}
