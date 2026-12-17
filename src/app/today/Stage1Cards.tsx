"use client";

import { useState } from "react";
import { completeStage } from "@/app/actions/learning";
import type { Card } from "@/lib/learning";
import { BEAR, STAGE1_LINES } from "@/lib/lines";
import { Bubble, Progress, SubmitButton } from "./parts";
import { sfx } from "@/lib/sound";
import Ico from "@/components/Ico";

/** 예문 속 단어(또는 바뀌지 않는 앞부분)를 굵게 */
function Example({ text, word }: { text: string; word: string }) {
  const stem = word.endsWith("다") && !text.includes(word) ? word.slice(0, -1) : word;
  const i = text.indexOf(stem);
  if (!stem || i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <b className="text-coat">{stem}</b>
      {text.slice(i + stem.length)}
    </>
  );
}

// 1단계: 단어 카드 8장을 넘겨 보기. 마지막 장까지 보면 완료 (PRD 6.5)
export default function Stage1Cards({ setId, cards, intro }: { setId: string; cards: Card[]; intro: string }) {
  const [idx, setIdx] = useState(0);
  const go = (i: number) => {
    sfx("flip"); // 카드 넘기는 쉭 소리
    setIdx(i);
  };
  const c = cards[idx];
  const last = idx === cards.length - 1;

  return (
    <section>
      <Progress stage={1} current={idx + 1} total={cards.length} />
      <div className="mb-5">
        <Bubble img={BEAR.img} name={BEAR.name}>
          {last ? STAGE1_LINES.last : intro}
        </Bubble>
      </div>

      <article className="rounded-3xl border-2 border-line bg-card px-8 py-8" aria-live="polite">
        <p className="text-sm text-ink-soft">
          단서 {idx + 1} · {c.category}
        </p>
        <h2 className="mt-1 text-4xl font-bold tracking-wide">{c.word}</h2>
        <p className="mt-1 inline-block rounded-full bg-paper px-3 text-base text-ink-soft">{c.pos}</p>
        <p className="mt-5 text-xl">{c.meaning}</p>
        <p className="mt-5 rounded-2xl bg-paper px-5 py-4 text-xl">
          <span className="mr-2 text-base text-ink-soft">예문</span>
          <Example text={c.example} word={c.word} />
        </p>
      </article>

      <div className="mt-6 flex items-center justify-between gap-4">
        <button className="btn btn-soft" onClick={() => go(idx - 1)} disabled={idx === 0}>
          <Ico i="⬅️">앞 카드</Ico>
        </button>
        {!last ? (
          <button className="btn" onClick={() => go(idx + 1)}>
            <Ico i="➡️" after>
              다음 카드
            </Ico>
          </button>
        ) : (
          <form action={() => completeStage(setId, 1)}>
            <SubmitButton>
              <Ico i="📁">수사 파일 덮기</Ico>
            </SubmitButton>
          </form>
        )}
      </div>
    </section>
  );
}
