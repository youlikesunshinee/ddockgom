"use client";

import { useEffect, useState } from "react";
import { completeStage } from "@/app/actions/learning";
import type { Card } from "@/lib/learning";
import { BEAR, STAGE1_LINES } from "@/lib/lines";
import { VILLAGE_STREET, type Incident } from "@/lib/incidents";
import { Bubble, Progress, SubmitButton } from "./parts";
import { sfx } from "@/lib/sound";
import Ico from "@/components/Ico";
import IncidentScene from "./IncidentScene";

// 글자 하나 적는 데 걸리는 시간 (ms)
const WORD_MS = 190;
const TEXT_MS = 32;

/** 예문 속 단어(또는 바뀌지 않는 앞부분)를 굵게. upto: 앞에서부터 몇 글자까지 보일지 */
function Example({ text, word, upto }: { text: string; word: string; upto: number }) {
  const stem = word.endsWith("다") && !text.includes(word) ? word.slice(0, -1) : word;
  const i = stem ? text.indexOf(stem) : -1;
  const cut = (s: string, from: number) => s.slice(0, Math.max(0, Math.min(s.length, upto - from)));
  if (i < 0) return <>{cut(text, 0)}</>;
  return (
    <>
      {cut(text.slice(0, i), 0)}
      <b className="text-coat">{cut(stem, i)}</b>
      {cut(text.slice(i + stem.length), i + stem.length)}
    </>
  );
}

/** 지금 적고 있는 자리에서 움직이는 연필 */
const Pencil = () => (
  <span className="book-pencil" aria-hidden>
    ✏️
  </span>
);

/** 아직 안 적은 글자: 안 보이게 자리만 잡아 둠 (적는 동안 공책이 늘어나거나 줄이 바뀌지 않게) */
const Rest = ({ text }: { text: string }) => (
  <span className="invisible" aria-hidden>
    {text}
  </span>
);

// 1단계: 수사 파일(책)에 이번 주 단서 8개를 한 단어씩 적어 나가기. 마지막까지 적으면 완료 (PRD 6.5)
export default function Stage1Cards({
  setId,
  cards,
  intro,
  incident,
}: {
  setId: string;
  cards: Card[];
  intro: string;
  incident: Incident;
}) {
  const [opened, setOpened] = useState(false); // 우당탕 사건 뒤에 책을 펼침
  const [idx, setIdx] = useState(0);
  const [t, setT] = useState(0); // 지금 장에서 적힌 글자 수 (단어 → 뜻 → 예문 순서)
  const [stacked, setStacked] = useState<number[]>([]); // 아래 목록에 쌓인 단서 번호
  const c = cards[idx];
  const last = idx === cards.length - 1;

  const wLen = c.word.length;
  const mLen = c.meaning.length;
  const eLen = c.example.length;
  const total = wLen + mLen + eLen;
  const done = t >= total;

  // 한 글자씩 적기
  useEffect(() => {
    if (!opened || t >= total) return;
    const ms = t < wLen ? WORD_MS : TEXT_MS;
    const id = setTimeout(() => {
      if (t < wLen) sfx("write");
      else if (t % 5 === 0) sfx("write");
      setT(t + 1);
    }, t === 0 ? 450 : ms);
    return () => clearTimeout(id);
  }, [opened, t, total, wLen]);

  // 단어를 다 적으면 아래 '적어 둔 단서' 목록에 톡 쌓임
  const wordDone = t >= wLen;
  useEffect(() => {
    if (!opened || !wordDone || stacked.includes(idx)) return;
    const id = setTimeout(() => {
      sfx("stack");
      setStacked((s) => (s.includes(idx) ? s : [...s, idx]));
    }, 250);
    return () => clearTimeout(id);
  }, [opened, wordDone, idx, stacked]);

  const go = (i: number) => {
    sfx("flip"); // 책장 넘기는 쉭 소리
    setIdx(i);
    setT(stacked.includes(i) ? cards[i].word.length + cards[i].meaning.length + cards[i].example.length : 0); // 이미 적은 장은 바로 보임
  };

  if (!opened) return <IncidentScene incident={incident} img={VILLAGE_STREET} onNext={() => setOpened(true)} />;

  return (
    <section>
      <div className="wide:mb-3 wide:flex wide:flex-row-reverse wide:items-center wide:gap-8">
        <div className="wide:w-1/4">
          <Progress stage={1} current={idx + 1} total={cards.length} />
        </div>
        <div className="mb-5 wide:mb-0 wide:flex-1">
          <Bubble img={BEAR.img} name={BEAR.name}>
            {last && done ? STAGE1_LINES.last : intro}
          </Bubble>
        </div>
      </div>

      {/* 수사 파일: 줄 쳐진 공책. 누르면 적는 중인 글을 바로 다 보여 줌 */}
      <article className="book" aria-live="polite" onClick={() => !done && setT(total)}>
        <div className="book-page wide:grid wide:grid-cols-[1.25fr_1fr] wide:gap-x-8">
          <div>
          <p className="flex items-center justify-between text-sm text-ink-soft">
            <span>
              📁 수사 파일 · 단서 {idx + 1} · {c.category}
            </span>
            {!done && <span className="text-xs">눌러서 바로 보기</span>}
          </p>

          <h2 className="book-word mt-2">
            {c.word.slice(0, Math.min(t, wLen))}
            {t < wLen && <Pencil />}
            <Rest text={c.word.slice(t)} />
          </h2>
          <p className={`mt-1 inline-block rounded-full bg-paper px-3 text-base text-ink-soft transition-opacity ${wordDone ? "opacity-100" : "opacity-0"}`}>
            {c.pos}
          </p>

          <p className="book-line mt-4 text-xl">
            {c.meaning.slice(0, Math.max(0, Math.min(mLen, t - wLen)))}
            {t >= wLen && t < wLen + mLen && <Pencil />}
            <Rest text={c.meaning.slice(Math.max(0, t - wLen))} />
          </p>
          <p className={`book-line mt-3 text-xl transition-opacity ${t > wLen + mLen ? "opacity-100" : "opacity-0"}`}>
            <span className="mr-2 text-base text-ink-soft">예문</span>
            <Example text={c.example} word={c.word} upto={t - wLen - mLen} />
            {t > wLen + mLen && !done && <Pencil />}
            <Rest text={c.example.slice(Math.max(0, t - wLen - mLen))} />
          </p>

          {/* 적어 둔 단서: 한 단어씩 톡톡 쌓여요 */}
          </div>
          <div className="mt-7 border-t-2 border-dashed border-line pt-4 wide:mt-0 wide:border-t-0 wide:border-l-2 wide:pt-0 wide:pl-6">
            <p className="mb-2 text-sm font-bold text-ink-soft">
              적어 둔 단서 {stacked.length} / {cards.length}
            </p>
            <ol className="grid grid-cols-2 gap-x-6 gap-y-1">
              {cards.map((card, k) => {
                const has = stacked.includes(k);
                return (
                  <li key={k} className={`book-slot ${k === idx ? "book-slot-now" : ""}`}>
                    <span className="mr-1.5 text-sm text-ink-soft">{k + 1}</span>
                    {has ? <span className="book-slot-word">{card.word}</span> : <span className="text-line">　</span>}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </article>

      <div className="mt-6 flex items-center justify-between gap-4">
        <button className="btn btn-soft" onClick={() => go(idx - 1)} disabled={idx === 0}>
          <Ico i="⬅️">앞 장</Ico>
        </button>
        {!last ? (
          <button className="btn" onClick={() => go(idx + 1)} disabled={!wordDone}>
            <Ico i="➡️" after>
              다음 단서 적기
            </Ico>
          </button>
        ) : (
          <form action={() => completeStage(setId, 1)}>
            <SubmitButton disabled={stacked.length < cards.length}>
              <Ico i="📁">수사 파일 덮기</Ico>
            </SubmitButton>
          </form>
        )}
      </div>
    </section>
  );
}
