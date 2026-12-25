"use client";

import { useState } from "react";
import { completeStage, recordAnswer } from "@/app/actions/learning";
import type { QuizItem } from "@/lib/learning";
import { BEAR, HAM, type StageLines } from "@/lib/lines";
import { Bubble, Progress, SubmitButton } from "./parts";
import { sfx } from "@/lib/sound";
import Ico from "@/components/Ico";

const BLANK = "{{빈칸}}";
const MARKS = ["①", "②", "③", "④"];

/** 3단계 문장: 빈칸 자리를 네모로, 풀고 나면 정답을 채워 보여 줌 */
function Sentence({ text, fill }: { text: string; fill: string | null }) {
  const parts = text.split(BLANK);
  return (
    <p className="text-2xl leading-loose">
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 &&
            (fill ? (
              <b className="mx-1 rounded-lg bg-[#eaf6ec] px-2 text-coat">{fill}</b>
            ) : (
              <span
                className="mx-1 inline-block w-28 rounded-lg border-2 border-dashed border-coat bg-paper align-middle"
                style={{ height: "1.6em" }}
                aria-label="빈칸"
              />
            ))}
          {p}
        </span>
      ))}
    </p>
  );
}

type Status = "ask" | "correct" | "reveal";

/** 받침 있으면 "이었어.", 없으면 "였어." */
function wasEnding(word: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const batchim = code >= 0 && code <= 11171 && code % 28 !== 0;
  return batchim ? "이었어." : "였어.";
}

/**
 * 2·3단계 공통 문제 풀기 (PRD 6.5)
 *  틀림 1번 → 별햄이 힌트1, 2번 → 힌트2, 3번 → 해설과 정답.
 *  힌트 없이 첫 시도에 맞힌 것만 정답으로 기록합니다.
 */
export default function Quiz({
  setId,
  stage,
  items,
  answered,
  lines,
}: {
  setId: string;
  stage: 2 | 3 | 5;
  items: QuizItem[];
  /** 이미 기록된 문제 번호 (중간에 나갔다 들어온 경우 이어서) */
  answered: number[];
  lines: StageLines;
}) {
  const firstOpen = items.findIndex((q) => !answered.includes(q.no));
  const [idx, setIdx] = useState(firstOpen < 0 ? items.length : firstOpen);
  const [wrong, setWrong] = useState<number[]>([]);
  const [status, setStatus] = useState<Status>("ask");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);

  // 모두 풀었으면 마치기 화면
  if (idx >= items.length) {
    return (
      <section className="text-center">
        <Progress stage={stage} current={items.length} total={items.length} />
        <Bubble img={lines.img} name={lines.name}>
          {lines.correct}
        </Bubble>
        <form action={() => completeStage(setId, stage)} className="mt-8">
          <SubmitButton>
            <Ico i="✅">오늘 수사 마치기</Ico>
          </SubmitButton>
        </form>
      </section>
    );
  }

  const q = items[idx];
  const done = status !== "ask";

  async function save(firstTry: boolean) {
    setSaving(true);
    setSaveError(false);
    try {
      await recordAnswer(setId, stage, q.no, firstTry);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }

  function choose(i: number) {
    if (done || saving || wrong.includes(i)) return;
    if (i === q.answer) {
      sfx("correct");
      setStatus("correct");
      void save(wrong.length === 0);
      return;
    }
    const w = [...wrong, i];
    setWrong(w);
    sfx("wrong");
    if (w.length >= 3) {
      setStatus("reveal");
      void save(false);
    } else {
      sfx("hint", 0.35); // 별햄이 힌트 반짝
    }
  }

  function next() {
    setIdx(idx + 1);
    setWrong([]);
    setStatus("ask");
  }

  // 요원 한 줄: 처음엔 등장, 맞히면 맞힘, 틀리면 틀림
  const agentLine = status === "correct" ? lines.correct : wrong.length > 0 ? lines.wrong : lines.enter;
  const showAgent = idx === firstOpen || wrong.length > 0 || status === "correct";

  return (
    <section className="wide:grid wide:grid-cols-[1.5fr_1fr] wide:grid-rows-[auto_auto_auto_1fr] wide:gap-x-6">
      <div className="wide:col-span-2">
      <Progress stage={stage} current={idx + 1} total={items.length} />
      </div>

      {/* 세로 화면은 필요할 때만, 가로 화면은 오른쪽이 비지 않게 늘 보임 */}
      <div className={`mb-4 wide:col-start-2 wide:row-start-2 ${showAgent ? "" : "hidden wide:block"}`}>
        <Bubble img={lines.img} name={lines.name} tone={status === "correct" ? "good" : "plain"}>
          {agentLine}
        </Bubble>
      </div>

      <article className="wide:col-start-1 wide:row-start-2 wide:row-span-3 wide:self-start rounded-3xl border-2 border-line bg-card px-7 py-7">
        <p className="mb-3 inline-block rounded-full bg-paper px-3 text-base text-ink-soft">{q.label}</p>
        {q.prompt.includes(BLANK) ? (
          <Sentence text={q.prompt} fill={done ? q.options[q.answer] : null} />
        ) : (
          <p className="text-2xl leading-relaxed">{q.prompt}</p>
        )}

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {q.options.map((opt, i) => {
            const isWrong = wrong.includes(i);
            const isAnswer = done && i === q.answer;
            return (
              <button
                key={i}
                onClick={() => choose(i)}
                disabled={done || isWrong}
                aria-label={`${i + 1}번 ${opt}${isWrong ? ", 틀림" : ""}${isAnswer ? ", 정답" : ""}`}
                className={`flex min-h-16 items-center gap-3 rounded-2xl border-2 px-5 py-3 text-left text-xl font-bold transition ${
                  isAnswer
                    ? "border-[#4c9a5b] bg-[#eaf6ec] text-[#2d6b3a]"
                    : isWrong
                      ? "border-line bg-paper text-ink-soft line-through opacity-60"
                      : "border-coat bg-white text-ink hover:bg-[#eef3fa] active:scale-[0.98]"
                }`}
              >
                <span className="text-coat">{MARKS[i]}</span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>
      </article>

      <div className="mt-5 flex flex-col gap-3 wide:col-start-2 wide:row-start-3 wide:mt-0">
        {status === "ask" && wrong.length === 1 && (
          <Bubble img={HAM.img} name={HAM.name} tone="hint">
            반짝! {q.hint1}
          </Bubble>
        )}
        {status === "ask" && wrong.length === 2 && (
          <Bubble img={HAM.img} name={HAM.name} tone="hint">
            반짝반짝! {q.hint2}
          </Bubble>
        )}
        {status === "correct" && wrong.length > 0 && (
          <Bubble img={HAM.img} name={HAM.name} tone="good">
            {stage === 5 ? "단서로 되찾았어! 다음에 만나면 한 번에 잡자." : "단서로 찾아냈어! 이 단어는 5단계에서 한 번 더 만나자."}
          </Bubble>
        )}
        {status === "reveal" && (
          <Bubble img={BEAR.img} name={BEAR.name} tone="answer">
            정답은 <b>{q.options[q.answer]}</b>
            {wasEnding(q.options[q.answer])} {q.explanation}
          </Bubble>
        )}
      </div>

      {done && (
        <div className="mt-6 text-right wide:col-start-2 wide:row-start-4 wide:mt-4">
          {saveError ? (
            <p className="mb-2 text-danger">
              기록이 저장되지 않았어요. 인터넷을 확인하고 다시 눌러 주세요.
            </p>
          ) : null}
          {saveError ? (
            <button className="btn" onClick={() => save(status === "correct" && wrong.length === 0)}>
              <Ico i="💾">다시 저장</Ico>
            </button>
          ) : (
            <button className="btn" onClick={next} disabled={saving}>
              {saving ? (
                "저장하는 중…"
              ) : idx === items.length - 1 ? (
                <Ico i="🏁">마지막 문제 끝!</Ico>
              ) : (
                <Ico i="➡️" after>
                  다음 문제
                </Ico>
              )}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
