"use client";

import { useState, useTransition } from "react";
import { trySentence } from "@/app/actions/try-sentence";
import type { Feedback } from "@/lib/feedback";
import { BEAR, HAM } from "@/lib/lines";
import { Bubble } from "@/app/today/parts";

type V = { no: number; word: string; pos: string; meaning: string };
const idiom = (pos: string) => /속담|관용|사자성어/.test(pos);

export default function TrySentence({ grade, vocab }: { grade: number; vocab: V[] }) {
  const [a, setA] = useState(vocab[0]?.no ?? 0);
  const [b, setB] = useState(vocab[1]?.no ?? 0);
  const [text, setText] = useState("");
  const [log, setLog] = useState<{ text: string; fb: Feedback }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const picked = [a, b].map((no) => vocab.find((v) => v.no === no)).filter((v): v is V => Boolean(v));
  const situation = picked.some((v) => idiom(v.pos));

  function shuffle() {
    const plain = vocab.filter((v) => !idiom(v.pos));
    const x = vocab[Math.floor(Math.random() * vocab.length)];
    const pool = (idiom(x.pos) ? plain : vocab).filter((v) => v.no !== x.no);
    const y = pool[Math.floor(Math.random() * pool.length)];
    setA(x.no);
    setB(y?.no ?? 0);
    setLog([]);
  }

  function send() {
    setError(null);
    start(async () => {
      try {
        const fb = await trySentence(grade, [a, b], text, log.length + 1);
        setLog((l) => [...l, { text, fb }]);
      } catch {
        setError("보내지 못했어요. 다시 눌러 주세요.");
      }
    });
  }

  const sel = "field min-h-0 py-2";
  return (
    <section>
      <article className="rounded-3xl border-2 border-line bg-card px-7 py-6">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {[
            [a, setA],
            [b, setB],
          ].map(([val, set], i) => (
            <select
              key={i}
              value={val as number}
              onChange={(e) => {
                (set as (n: number) => void)(Number(e.target.value));
                setLog([]);
              }}
              className={`${sel} max-w-[14rem]`}
              aria-label={`단어 ${i + 1}`}
            >
              {vocab.map((v) => (
                <option key={v.no} value={v.no}>
                  {v.no}. {v.word}
                </option>
              ))}
            </select>
          ))}
          <button type="button" className="btn btn-soft min-h-0 px-4 py-2" onClick={shuffle}>
            🎲 아무 단어나
          </button>
        </div>
        <p className="mb-3 text-lg font-bold">
          {situation ? "이 표현이 어울리는 상황을 문장으로 써 보세요. (표현을 꼭 넣지 않아도 돼요)" : "두 단어를 모두 넣어 문장을 만들어 보세요."}
        </p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {picked.map((w) => (
            <li key={w.no} className="rounded-2xl bg-paper px-4 py-3">
              <b className="text-2xl text-coat">{w.word}</b> <span className="text-sm text-ink-soft">{w.pos}</span>
              <p className="mt-1">{w.meaning}</p>
            </li>
          ))}
        </ul>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={200}
          rows={3}
          disabled={pending}
          placeholder="여기에 문장을 써 보세요"
          className="field mt-5 min-h-28 resize-none text-xl leading-relaxed"
          aria-label="문장"
        />
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-sm text-ink-soft">{log.length > 0 && `${log.length}번째까지 보냄 (학생은 3번까지)`}</span>
          <button className="btn" onClick={send} disabled={pending || text.trim().length < 2}>
            📮 똑곰이에게 보내기
          </button>
        </div>
      </article>

      {pending && (
        <div className="mt-5" role="status">
          <Bubble img={BEAR.img} name={BEAR.name}>
            똑곰이가 문장을 읽는 중이에요 (조금만 기다려요)…
          </Bubble>
        </div>
      )}
      {error && <p className="mt-4 text-danger">{error}</p>}

      <ol className="mt-5 flex flex-col-reverse gap-6">
        {log.map(({ text: t, fb }, i) => (
          <li key={i} className="flex flex-col gap-3">
            <p className="rounded-2xl bg-card px-5 py-3 text-lg">
              <span className="mr-2 text-sm text-ink-soft">{i + 1}번째 문장</span>
              {t}
            </p>
            <Bubble img={BEAR.img} name={BEAR.name} tone={fb.passed ? "good" : "answer"}>
              {fb.question}
            </Bubble>
            <Bubble img={HAM.img} name={HAM.name} tone="hint">
              {fb.clue}
            </Bubble>
            <p className="text-right text-sm text-ink-soft">
              {fb.passed ? "✅ 통과" : "✏️ 다시 쓰기"} · {fb.flagged ? "⚠ 금지어·부적절 표현 · " : ""}
              {fb.fallback ? "기본 조언 (AI 아님)" : "🤖 AI 조언"}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
