"use client";

import Image from "next/image";
import { useState } from "react";
import { finishStory } from "@/app/actions/story";
import { SubmitButton } from "@/app/today/parts";
import { phrases } from "@/components/Phrases";
import { markNick } from "@/lib/nick";
import Fit from "@/components/Fit";
import Ico from "@/components/Ico";

type Line = { who?: string; text: string };

// 시작 이야기 (PRD 7.7 줄거리). 한 장에 화면 3~4줄: 장면 한 줄 + 대사.
// 해설은 가운데, 캐릭터 대사는 왼쪽
function pages(nick: string): { title: string; lines: Line[] }[] {
  return [
    {
      title: "탐정 사무소의 아침",
      lines: [
        { text: "햇살이 스며드는 아침, 단어 탐정 사무소에 '딸랑' 종이 울렸어요." },
        { who: "똑곰이", text: "안녕! 나는 단어 탐정 똑곰이야." },
        { who: "별햄이", text: "나는 별햄이! 별이 반짝 켜지면 단서를 알려 줄게." },
      ],
    },
    {
      title: "한 번도 못 이긴 친구들",
      lines: [
        { text: "엉멍이, 고냥이, 끼토, 번짹은 매주 똑곰이와 단어 게임을 했어요." },
        { text: "하지만 단 한 번도 이긴 적이 없었지요." },
        { who: "고냥이", text: "또 졌다냥… 대체 어떻게 다 아는 거냥?" },
      ],
    },
    {
      title: "공부 대신 지름길",
      lines: [
        { text: "어느 날 밤, 넷은 낡은 창고에 몰래 모였어요." },
        { who: "고냥이", text: "공부는 귀찮아. 그냥 이기는 방법 없을까?" },
        { text: "공부는 하지 않고 이기려고만 하다 보니, 몸이 점점 로봇이 되어 버렸어요." },
      ],
    },
    {
      title: "깡깡단 등장!",
      lines: [
        { text: "다음 날 아침, 사무소 앞에 '깡! 깡!' 쇳소리가 울렸어요." },
        { who: "엉멍이", text: "치익- 우리는 깡깡단! 이번엔 꼭 똑곰이를 이길 테다 멍!" },
        { text: "친구들의 눈이 차가운 불빛으로 바뀌어 있었어요." },
      ],
    },
    {
      title: "반짝이는 단서",
      lines: [
        { text: "그날 밤, 별햄이 머리 위로 별 하나가 번쩍 빛났어요." },
        { who: "별햄이", text: "똑곰아! 단어를 정확히 익히면 로봇이 풀린대!" },
        { who: "똑곰이", text: "뜻도, 비슷한 말도, 쓰는 법도 다?" },
      ],
    },
    {
      title: "친구들을 되찾자",
      lines: [
        { text: "똑곰이는 모자를 고쳐 쓰고 돋보기를 꼭 쥐었어요." },
        {
          who: "똑곰이",
          text: `친구들을 되찾으려면 단어 단서가 필요해. ${markNick(nick)} 탐정, 나랑 같이 찾아 줄래?`,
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
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 wide:py-4">
      <Fit>
      <p className="bubble-text mb-3 text-center text-lg text-ink-soft" aria-live="polite">
        {i + 1} / {all.length} · {p.title}
      </p>

      {/* 그림 아래쪽의 빈 종이 부분은 잘라 내고(위 75%만) 글은 그 아래에 단색 바탕으로 */}
      <div className="relative w-full overflow-hidden rounded-3xl bg-paper wide:mx-auto wide:w-[106vh] wide:max-w-full" style={{ aspectRatio: "1344 / 580" }}>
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
      <section className="bubble-text mt-6 flex flex-col gap-3 rounded-3xl bg-card px-6 py-6 wide:mt-4 wide:py-4 text-center text-xl leading-relaxed">
        {p.lines.map((l, k) => (
          // 캐릭터 대사는 왼쪽, 해설은 가운데
          <p key={k} className={l.who ? "text-left" : "text-center"}>
            {l.who && <b className="mr-2 text-coat">{l.who}</b>}
            {phrases(l.who ? `"${l.text}"` : l.text)}
          </p>
        ))}
      </section>

      <div className="mt-6 flex items-center justify-between gap-4 wide:mt-4">
        <button className="btn btn-soft" onClick={() => setI(i - 1)} disabled={i === 0}>
          <Ico i="⬅️">앞으로</Ico>
        </button>
        {last ? (
          <form action={finishStory}>
            <SubmitButton>
              <Ico i="🤝">좋아, 같이 하자!</Ico>
            </SubmitButton>
          </form>
        ) : (
          <button className="btn" onClick={() => setI(i + 1)}>
            <Ico i="➡️" after>
              다음
            </Ico>
          </button>
        )}
      </div>
      </Fit>
    </main>
  );
}
