"use client";

import Link from "next/link";
import { Nick } from "@/components/Phrases";
import Backdrop from "@/components/Backdrop";
import Fit from "@/components/Fit";
import Ico from "@/components/Ico";
import SoundToggle from "@/components/SoundToggle";
import { useState, useTransition } from "react";
import { submitDiagnosis, type DiagAnswer, type DiagResult } from "@/app/actions/diagnosis";
import type { DiagItem } from "@/lib/diagnosis";
import { BEAR, HAM } from "@/lib/lines";
import { Bubble, Progress } from "@/app/today/parts";

const MARKS = ["①", "②", "③", "④"];

// 진단 30문항: 정답·오답을 바로 알려 주지 않고 차례로 풉니다 (실력 확인이라서)
export default function CheckQuiz({ nickname, items }: { nickname: string; items: DiagItem[] }) {
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<DiagAnswer[]>([]);
  const [result, setResult] = useState<DiagResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function send(all: DiagAnswer[]) {
    setError(null);
    start(async () => {
      try {
        setResult(await submitDiagnosis(all));
      } catch {
        setError("저장이 안 됐어요. 인터넷을 확인하고 다시 눌러 주세요.");
      }
    });
  }

  function pick(choice: number) {
    const q = items[idx];
    const all = [...answers, { grade: q.grade, no: q.no, choice }];
    setAnswers(all);
    if (idx + 1 < items.length) setIdx(idx + 1);
    else send(all);
  }

  if (!started) {
    return (
      <Shell>
        <Bubble img={BEAR.img} name={BEAR.name}>
          <Nick>{nickname}</Nick> 탐정, 수사를 시작하기 전에 탐정 실력을 확인해 볼게. 단어를 보고 알맞은 뜻을 골라 줘. 모두 30문제야.
        </Bubble>
        <div className="mt-4">
          <Bubble img={HAM.img} name={HAM.name} tone="hint">
            모르는 단어는 「잘 모르겠어요」를 눌러도 괜찮아! 그래야 딱 맞는 단어부터 시작할 수 있어.
          </Bubble>
        </div>
        <div className="mt-8 text-center">
          <button className="btn" onClick={() => setStarted(true)}>
            <Ico i="🎯">실력 확인 시작!</Ico>
          </button>
        </div>
      </Shell>
    );
  }

  if (result) {
    return (
      <Shell>
        <p className="text-center text-6xl" aria-hidden>
          🔎
        </p>
        <h1 className="mt-3 text-center text-3xl font-bold">실력 확인 끝!</h1>
        <div className="mt-6">
          <Bubble img={BEAR.img} name={BEAR.name} tone="good">
            멋져! <Nick>{nickname}</Nick> 탐정은 <b>{result.assigned}학년 단어</b>부터 수사를 시작하자. 친구들을 되찾으러 가볼까?
          </Bubble>
        </div>
        <div className="mt-8 text-center">
          <Link href="/today" className="btn">
            <Ico i="🚀">첫 수사 시작하기</Ico>
          </Link>
        </div>
      </Shell>
    );
  }

  const q = items[Math.min(idx, items.length - 1)];
  const busy = pending || answers.length === items.length;
  return (
    <Shell>
      <Progress label="실력 확인" current={Math.min(idx + 1, items.length)} total={items.length} />
      <article className="rounded-3xl border-2 border-line bg-card px-7 py-7">
        <p className="text-lg text-ink-soft">이 단어의 뜻은?</p>
        <h2 className="mt-1 text-4xl font-bold tracking-wide">{q.word}</h2>
        <div className="mt-6 flex flex-col gap-3 wide:grid wide:grid-cols-2">
          {q.options.map((o, i) => (
            <button
              key={o.no}
              disabled={busy}
              onClick={() => pick(o.no)}
              className="flex min-h-16 items-center gap-3 rounded-2xl border-2 border-coat bg-white px-5 py-3 text-left text-xl hover:bg-[#eef3fa] active:scale-[0.98]"
            >
              <span className="font-bold text-coat">{MARKS[i]}</span>
              <span>{o.meaning}</span>
            </button>
          ))}
          <button disabled={busy} onClick={() => pick(0)} className="btn btn-soft mt-2 self-end wide:col-span-2 wide:justify-self-end">
            <Ico i="🤔">잘 모르겠어요</Ico>
          </button>
        </div>
      </article>
      {busy && !error && <p className="mt-4 text-center text-ink-soft">채점하는 중…</p>}
      {error && (
        <div className="mt-4 text-center">
          <p className="mb-2 text-danger">{error}</p>
          <button className="btn" onClick={() => send(answers)}>
            <Ico i="📮">다시 보내기</Ico>
          </button>
        </div>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-8 wide:max-w-4xl wide:py-4">
      <Backdrop />
      <Fit>
      <div className="-mt-4 wide:mt-0 mb-2 flex justify-end">
        <SoundToggle />
      </div>
      {children}
      </Fit>
    </main>
  );
}
