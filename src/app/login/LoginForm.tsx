"use client";

import Image from "next/image";
import { useActionState, useRef } from "react";
import { studentAuth, type LoginState } from "@/app/actions/student-auth";
import { Nick } from "@/components/Phrases";

// 참조 시안의 출입증 색 (그림에서 뽑은 파랑)
const PASS_BLUE = "#3a6199";

/** 출입증 파란 띠: 똑곰이 얼굴 + 제목 + 금색 배지 (얼굴·배지는 선생님 시안에서 잘라 냄) */
function PassHead() {
  return (
    <div className="flex items-center gap-3 px-4 py-3 text-white" style={{ background: PASS_BLUE }}>
      <span className="relative block size-16 shrink-0 overflow-hidden rounded-full border-[3px] border-white bg-paper">
        <Image src="/art/pass-bear.png" alt="" fill sizes="128px" className="scale-[1.08] object-cover" />
      </span>
      <div className="text-left leading-tight">
        <p className="font-jua text-[1.8rem]">탐정 출입증</p>
        <p className="text-xs font-bold tracking-[0.2em] opacity-85">DETECTIVE PASS</p>
      </div>
      <span className="relative ml-auto block h-14 w-12 shrink-0">
        <Image src="/art/pass-badge.png" alt="" fill sizes="96px" className="object-contain" />
      </span>
    </div>
  );
}

/** 클립보드 집게 (회색 금속) */
function Clip() {
  return (
    <span aria-hidden className="absolute -top-5 left-1/2 z-10 h-9 w-28 -translate-x-1/2 rounded-xl border-2 border-[#8d9097] bg-gradient-to-b from-[#e7e8eb] to-[#b9bcc2] shadow-md">
      <span className="absolute -top-3 left-1/2 block size-5 -translate-x-1/2 rounded-full border-[3px] border-[#8d9097] bg-transparent" />
    </span>
  );
}

/** 시작 화면의 "탐정 출입증" 버튼 + 누르면 뜨는 로그인 팝업 */
export default function LoginStart() {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="pass-bob flex w-[min(21rem,86vw)] flex-col overflow-hidden landscape:md:w-auto landscape:md:flex-row landscape:md:items-stretch rounded-2xl border-4 border-[#fdf8ee] bg-[#fdf8ee] text-ink shadow-[0_10px_0_rgba(80,55,30,0.25)] active:scale-[0.98]"
      >
        <PassHead />
        <span className="flex items-center justify-center gap-2 px-5 py-2.5 font-jua text-2xl text-[#3a6199] landscape:md:px-7">
          <span aria-hidden>👆</span> 눌러서 수사 시작!
        </span>
      </button>

      <dialog
        ref={ref}
        className="pass-dialog m-auto w-[min(27rem,92vw)] overflow-visible bg-transparent p-0 text-ink"
        aria-label="탐정 출입증"
      >
        {/* 클립보드 판 위에 종이 */}
        <div className="relative mt-6 rounded-[1.6rem] bg-[#b5814f] p-3 shadow-2xl">
          <Clip />
          <div className="relative overflow-hidden rounded-2xl bg-[#fdf8ee]">
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label="닫기"
              className="absolute top-2 right-2 z-10 grid size-10 place-items-center rounded-full bg-white/90 text-xl text-ink-soft shadow"
            >
              ✕
            </button>
            <div className="px-5 pt-8">
              <PassHead />
            </div>
            <div className="px-6 pt-5 pb-6">
              <LoginForm />
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}

function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(studentAuth, { step: "login" });

  if (state.step === "setPin") {
    return (
      <>
        <form action={action} className="flex flex-col gap-5" key="setPin">
          <input type="hidden" name="mode" value="setPin" />
          <input type="hidden" name="number" value={state.number} />
          <input type="hidden" name="nickname" value={state.nickname} />
          <p className="rounded-2xl bg-paper p-4 text-center">
            <b>
              <Nick>{state.nickname}</Nick> 탐정
            </b>
            , 처음 왔네요!
            <br />
            나만 아는 <b>숫자 4개</b>로 비밀번호를 정해요.
          </p>
          <PinField name="pin" label="새 비밀번호" />
          <PinField name="pin2" label="한 번 더 쓰기" />
          {state.error && <ErrorText>{state.error}</ErrorText>}
          <button className="btn mt-1 rounded-full font-jua text-2xl font-normal shadow-[0_5px_0_#234a80]" disabled={pending}>
            {pending ? "저장하는 중…" : "🔑 비밀번호 정하기"}
          </button>
        </form>
      </>
    );
  }

  return (
    <>
      <form action={action} className="flex flex-col gap-4" key="login">
        <input type="hidden" name="mode" value="login" />
        <div className="grid grid-cols-[6rem_1fr] gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-bold">번호</span>
            <input
              name="number"
              className="field text-center"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={2}
              autoComplete="off"
              defaultValue={state.number}
              required
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-bold">별명</span>
            <input name="nickname" className="field" autoComplete="off" maxLength={20} defaultValue={state.nickname} required />
          </label>
        </div>
        <PinField name="pin" label="비밀번호 (숫자 4개)" />
        <p className="-mt-2 text-sm text-ink-soft">
          처음 온 탐정은 내 번호·별명과 <b>새로 정할 비밀번호</b>를 쓰면 바로 출입증이 만들어져요. 다음부터는 똑같이 쓰고 들어와요.
        </p>
        {state.error && <ErrorText>{state.error}</ErrorText>}
        <button className="btn mt-1 rounded-full font-jua text-2xl font-normal shadow-[0_5px_0_#234a80]" disabled={pending}>
          {pending ? "확인하는 중…" : "✨ 🔎 수사 시작! ✨"}
        </button>
      </form>
    </>
  );
}

function PinField({ name, label, hint }: { name: string; label: string; hint?: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-bold">
        {label}
        {hint && <span className="ml-2 text-sm font-normal text-ink-soft">{hint}</span>}
      </span>
      <input
        name={name}
        type="password"
        className="field tracking-[0.5em]"
        inputMode="numeric"
        pattern="[0-9]{4}"
        maxLength={4}
        autoComplete="off"
      />
    </label>
  );
}

function ErrorText({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="rounded-xl bg-[#fdecea] px-4 py-3 text-danger">
      {children}
    </p>
  );
}
