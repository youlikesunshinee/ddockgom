"use client";

import Image from "next/image";
import { useFormStatus } from "react-dom";
import { phrases } from "@/components/Phrases";

/** 캐릭터 그림 (동그라미 없이 단독으로) */
export function Portrait({ img, name, size = 112 }: { img: string; name: string; size?: number }) {
  // 별햄이는 똑곰이보다 훨씬 작은 햄스터: 같은 자리에서 1/3 크기로, 발이 바닥에 닿게
  const inner = img.includes("hamster") ? Math.round(size / 3) : size;
  return (
    <span className="relative flex shrink-0 items-end justify-center" style={{ width: size, height: size }}>
      <span className="relative block" style={{ width: inner, height: inner }}>
        {/* 흰 캐릭터(별햄이)도 크림색 바탕에서 또렷하게: 아주 옅은 그림자 */}
        <Image src={img} alt={name} fill sizes={`${inner * 2}px`} className="object-contain object-bottom drop-shadow-[0_2px_3px_rgba(80,60,30,0.28)]" />
      </span>
    </span>
  );
}

/** 캐릭터 말풍선 */
export function Bubble({
  img,
  name,
  children,
  tone = "plain",
}: {
  img: string;
  name: string;
  children: React.ReactNode;
  tone?: "plain" | "hint" | "good" | "answer";
}) {
  const [bg, bd] = {
    plain: ["var(--card)", "var(--line)"],
    hint: ["#fff8e1", "var(--bear)"],
    good: ["#eaf6ec", "#7cbf8a"],
    answer: ["#eef3fa", "var(--coat)"],
  }[tone];
  return (
    <div className="flex items-start gap-6" role="status">
      <div className="flex w-28 shrink-0 flex-col items-center">
        <Portrait img={img} name={name} />
        <span className="mt-1 text-sm font-bold text-ink-soft">{name}</span>
      </div>
      {/* 말풍선 가운데를 캐릭터 그림 가운데(112px 높이)에 맞춤 */}
      <div className="flex min-h-28 flex-1 items-center">
        <div className="relative w-full rounded-3xl border-2 px-5 py-3" style={{ background: bg, borderColor: bd }}>
          {/* 웹툰 말풍선 꼬리: 캐릭터 쪽으로 휘어짐 (오른쪽 끝이 테두리를 덮어 이어져 보임) */}
          <svg
            aria-hidden
            width="30"
            height="30"
            viewBox="0 0 30 30"
            className="absolute"
            style={{ left: -27, top: "min(50%, 56px)", transform: "translateY(-45%)" }}
          >
            <path d="M30 4 C20 8 9 15 1 26 C11 22 21 21 30 21" fill={bg} stroke={bd} strokeWidth="2" strokeLinejoin="round" />
          </svg>
          {/* 캐릭터 대사는 왼쪽 정렬. 긴 글은 문장·쉼표에서 먼저 나누고 줄 길이를 비슷하게 */}
          <p className="bubble-text text-left text-lg text-balance">{phrases(children)}</p>
        </div>
      </div>
    </div>
  );
}

/** 화면 위쪽 진행 상황 (PRD 5.1: "2단계 · 3/8") */
export function Progress({
  stage,
  label,
  current,
  total,
}: {
  stage?: number;
  label?: string;
  current: number;
  total: number;
}) {
  const name = label ?? `${stage}단계`;
  return (
    <div className="mb-5" aria-label={`${name}, ${total}개 중 ${current}번째`}>
      <div className="mb-2 flex justify-between font-bold">
        <span>{name}</span>
        <span>
          {current} / {total}
        </span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-coat transition-all" style={{ width: `${(current / total) * 100}%` }} />
      </div>
    </div>
  );
}

/** 폼 제출 버튼 (누르는 동안 막기) */
export function SubmitButton({
  children,
  className = "btn",
  disabled = false,
}: {
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending || disabled}>
      {pending ? "저장하는 중…" : children}
    </button>
  );
}
