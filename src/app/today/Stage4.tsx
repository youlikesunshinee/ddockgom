"use client";

import { useState, useTransition } from "react";
import { completeStage } from "@/app/actions/learning";
import { submitSentence } from "@/app/actions/sentence";
import type { SentenceAttempt } from "@/lib/store";
import { BEAR, HAM, type StageLines } from "@/lib/lines";
import { Bubble, Progress, SubmitButton } from "./parts";
import { sfx } from "@/lib/sound";
import Ico from "@/components/Ico";

type Word = { word: string; pos: string; meaning: string; example: string };
const MAX = 3;

// 4단계: 앱이 정한 단어 2개로 문장 쓰기 + AI 피드백, 다시 쓰기 최대 2번 (PRD 6.6)
export default function Stage4({
  setId,
  words,
  situation,
  initial,
  lines,
}: {
  setId: string;
  words: Word[];
  /** 속담류가 있으면 "어울리는 상황 쓰기" 과제 */
  situation: boolean;
  initial: SentenceAttempt[];
  lines: StageLines;
}) {
  const [attempts, setAttempts] = useState(initial);
  const [text, setText] = useState(initial.at(-1)?.text ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const last = attempts.at(-1);
  const passed = attempts.some((a) => a.passed);
  const done = passed || attempts.length >= MAX;

  function send() {
    setError(null);
    start(async () => {
      try {
        const r = await submitSentence(setId, text);
        setAttempts(r.attempts);
        sfx(r.attempts.some((a) => a.passed) ? "correct" : "wrong");
      } catch {
        setError("보내지 못했어요. 문장을 확인하고 다시 눌러 주세요.");
      }
    });
  }

  const agentLine = !last ? lines.enter : passed && attempts.length === 1 ? lines.correct : passed ? lines.correct : lines.wrong;

  return (
    <section className="wide:grid wide:grid-cols-[1.5fr_1fr] wide:grid-rows-[auto_auto_auto_1fr] wide:gap-x-6">
      <div className="wide:col-span-2">
      <Progress label="4단계 · 문장 만들기" current={Math.min(attempts.length + (done ? 0 : 1), MAX)} total={MAX} />
      </div>
      <div className="mb-4 wide:col-start-2 wide:row-start-2">
        <Bubble img={lines.img} name={lines.name} tone={passed ? "good" : "plain"}>
          {agentLine}
        </Bubble>
      </div>

      <article className="wide:col-start-1 wide:row-start-2 wide:row-span-3 wide:self-start rounded-3xl border-2 border-line bg-card px-7 py-6">
        <p className="mb-3 text-lg font-bold">
          {situation
            ? "이 표현이 어울리는 상황을 문장으로 써 보세요. (표현을 꼭 넣지 않아도 돼요)"
            : "두 단어를 모두 넣어 문장을 만들어 보세요."}
        </p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {words.map((w) => (
            <li key={w.word} className="rounded-2xl bg-paper px-4 py-3">
              <b className="text-2xl text-coat">{w.word}</b> <span className="text-sm text-ink-soft">{w.pos}</span>
              <p className="mt-1">{w.meaning}</p>
            </li>
          ))}
        </ul>

        {!done && (
          <>
            <label className="mt-5 block">
              <span className="sr-only">내 문장</span>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={200}
                rows={3}
                disabled={pending}
                placeholder="여기에 문장을 써 보세요"
                className="field min-h-28 resize-none text-xl leading-relaxed"
              />
            </label>
            <p className="mt-2 text-sm text-ink-soft">실명이나 개인 이야기는 쓰지 않아요.</p>
            <div className="mt-4 text-right">
              <button className="btn" onClick={send} disabled={pending || text.trim().length < 2}>
                {attempts.length === 0 ? (
                  <Ico i="📮">똑곰이에게 보내기</Ico>
                ) : (
                  <Ico i="✏️">{`다시 써서 보내기 (${attempts.length}/${MAX - 1})`}</Ico>
                )}
              </button>
            </div>
          </>
        )}
      </article>

      <div className="wide:col-start-2 wide:row-start-3">
      {pending && (
        <div className="mt-5 wide:mt-0" role="status">
          <Bubble img={BEAR.img} name={BEAR.name}>
            똑곰이가 문장을 읽는 중이에요 (조금만 기다려요)…
          </Bubble>
        </div>
      )}
      {error && <p className="mt-4 text-danger">{error}</p>}

      {last && !pending && (
        <div className="mt-5 flex flex-col gap-3 wide:mt-0">
          <p className="rounded-2xl bg-card px-5 py-3 text-lg">
            <span className="mr-2 text-sm text-ink-soft">내 문장</span>
            {last.text}
          </p>
          <Bubble img={BEAR.img} name={BEAR.name} tone={passed ? "good" : "answer"}>
            {last.question}
          </Bubble>
          <Bubble img={HAM.img} name={HAM.name} tone="hint">
            {last.clue}
          </Bubble>
          {done && !passed && (
            <Bubble img={BEAR.img} name={BEAR.name} tone="good">
              세 번이나 써 본 것만으로도 멋진 탐정이에요! 참고 예시를 보고 다음에 또 써 봐요.
              {words.map((w) => (
                <span key={w.word} className="mt-2 block">
                  <b className="text-coat">{w.word}</b> — {w.example}
                </span>
              ))}
            </Bubble>
          )}
        </div>
      )}

      {done && (
        <form action={() => completeStage(setId, 4)} className="mt-6 text-right">
          <SubmitButton>
            <Ico i="✅">오늘 수사 마치기</Ico>
          </SubmitButton>
        </form>
      )}
      </div>
    </section>
  );
}
