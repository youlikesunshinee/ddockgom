"use client";

import Image from "next/image";
import { useState } from "react";
import { finishStory } from "@/app/actions/story";
import { SubmitButton } from "@/app/today/parts";
import { phrases } from "@/components/Phrases";

type Line = { who?: string; text: string };

// PRD 7.7 표의 글 그대로. 한 장에 1~2문장, 큰 글씨
function pages(nick: string): { title: string; lines: Line[] }[] {
  return [
    {
      title: "탐정 사무소의 아침",
      lines: [
        { who: "똑곰이", text: "안녕! 나는 단어 탐정 똑곰이야." },
        { who: "별햄이", text: "나는 별햄이! 반짝 생각이 떠오르면 알려 줄게." },
      ],
    },
    {
      title: "한 번도 못 이긴 친구들",
      lines: [{ text: "네 친구는 단어 게임에서 똑곰이를 한 번도 이긴 적이 없어요." }],
    },
    {
      title: "공부 대신 지름길",
      lines: [
        { who: "고냥이", text: "공부는 귀찮아. 그냥 이기는 방법 없을까?" },
        { text: "공부는 하지 않고 이기려고만 하다 보니, 몸이 점점 로봇이 되어 버렸어요." },
      ],
    },
    {
      title: "깡깡단 등장!",
      lines: [{ who: "엉멍이", text: "우리는 깡깡단! 이번엔 꼭 똑곰이를 이길 테다!" }],
    },
    {
      title: "반짝이는 단서",
      lines: [{ who: "별햄이", text: "똑곰아! 단어를 정확히 익히면 로봇이 풀린대!" }],
    },
    {
      title: "친구들을 되찾자",
      lines: [
        {
          who: "똑곰이",
          text: `친구들을 되찾으려면 단어 단서가 필요해. ${nick} 탐정, 나랑 같이 찾아 줄래?`,
        },
      ],
    },
  ];
}

export default function StoryPages({ nickname }: { nickname: string }) {
  const all = pages(nickname);
  const [i, setI] = useState(0);
  const p = all[i];
  const last = i === all.length - 1;

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6">
      <p className="bubble-text mb-3 text-center text-lg text-ink-soft" aria-live="polite">
        {i + 1} / {all.length} · {p.title}
      </p>

      {/* 그림 아래쪽의 빈 종이 부분은 잘라 내고(위 75%만) 글은 그 아래에 단색 바탕으로 */}
      <div className="relative w-full overflow-hidden rounded-3xl bg-paper" style={{ aspectRatio: "1344 / 580" }}>
        <Image
          src={`/art/story-${i + 1}.png`}
          alt={p.title}
          fill
          priority
          sizes="(max-width: 900px) 100vw, 900px"
          className="object-cover object-top"
        />
      </div>

      {/* 말풍선과 같은 대사 글꼴, 줄 길이 비슷하게 가운데로 */}
      <section className="bubble-text mt-6 flex flex-col gap-3 rounded-3xl bg-card px-6 py-6 text-center text-xl leading-relaxed">
        {p.lines.map((l, k) => (
          // 캐릭터 대사는 왼쪽, 해설은 가운데
          <p key={k} className={l.who ? "text-left" : "text-center"}>
            {l.who && <b className="mr-2 text-coat">{l.who}</b>}
            {phrases(l.who ? `"${l.text}"` : l.text)}
          </p>
        ))}
      </section>

      <div className="mt-6 flex items-center justify-between gap-4">
        <button className="btn btn-soft" onClick={() => setI(i - 1)} disabled={i === 0}>
          ← 앞으로
        </button>
        {last ? (
          <form action={finishStory}>
            <SubmitButton>좋아, 같이 하자!</SubmitButton>
          </form>
        ) : (
          <button className="btn" onClick={() => setI(i + 1)}>
            다음 →
          </button>
        )}
      </div>
    </main>
  );
}
