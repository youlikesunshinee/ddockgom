"use client";

import { useActionState } from "react";
import { loginTeacher, type FormMsg } from "@/app/actions/teacher";

export default function TeacherLoginForm() {
  const [state, action, pending] = useActionState<FormMsg, FormData>(loginTeacher, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="font-bold">교사 비밀번호</span>
        <input name="password" type="password" className="field" autoComplete="current-password" required />
      </label>
      {state.error && (
        <p role="alert" className="rounded-xl bg-[#fdecea] px-4 py-3 text-danger">
          {state.error}
        </p>
      )}
      <button className="btn" disabled={pending}>
        {pending ? "확인하는 중…" : "들어가기"}
      </button>
    </form>
  );
}
