"use client";

import Image from "next/image";
import { useFormStatus } from "react-dom";
import { phrases } from "@/components/Phrases";

/** 캐릭터 그림 (크림색 바탕 그림도 어울리게 종이색 동그라미 안에) */
export function Portrait({ img, name, size = 80 }: { img: string; name: string; size?: number }) {
  return (
    <span
      className="relative block shrink-0 overflow-hidden rounded-full border-2 border-line bg-paper"
      style={{ width: size, height: size }}
    >
      <Image src={img} alt={name} fill sizes={`${size * 2}px`} className="object-contain p-1" />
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
  const toneClass = {
    plain: "bg-card border-line",
    hint: "bg-[#fff8e1] border-bear",
    good: "bg-[#eaf6ec] border-[#7cbf8a]",
    answer: "bg-[#eef3fa] border-coat",
  }[tone];
  return (
    <div className="flex items-start gap-3" role="status">
      <div className="flex w-20 shrink-0 flex-col items-center">
        <Portrait img={img} name={name} />
        <span className="mt-1 text-sm font-bold text-ink-soft">{name}</span>
      </div>
      {/* 캐릭터 대사는 왼쪽 정렬. 긴 글은 문장·쉼표에서 먼저 나누고 줄 길이를 비슷하게 */}
      <p className={`bubble-text flex-1 rounded-2xl border-2 px-5 py-3 text-left text-lg text-balance ${toneClass}`}>{phrases(children)}</p>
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
