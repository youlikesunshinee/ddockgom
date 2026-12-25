"use client";

import Image from "next/image";
import { useEffect } from "react";
import { sfx } from "@/lib/sound";
import Ico from "@/components/Ico";
import type { Incident } from "@/lib/incidents";
import { phrases } from "@/components/Phrases";

/**
 * 우당탕 사건 장면: 화면이 흔들리고, 소리 글자가 펑 튀어나오고, 글자 조각이 흩날리고,
 * 범인(깡깡단)이 화면을 휙 가로질러 달아남 → 버튼을 누르면 다음(장소 도착/수사 파일)으로.
 */
export default function IncidentScene({
  incident,
  img,
  actor,
  onNext,
}: {
  incident: Incident;
  /** 배경 (그날 장소 그림) */
  img: string;
  /** 휙 지나가는 깡깡단 그림 (없으면 incident.flyer 이모지) */
  actor?: { name: string; img: string };
  onNext: () => void;
}) {
  useEffect(() => {
    sfx("crash", 0.15);
  }, []);

  return (
    <section className="incident wide:grid wide:grid-cols-[1.5fr_1fr] wide:items-center wide:gap-x-6" aria-live="polite">
      <div className="incident-stage wide:row-span-2 relative w-full overflow-hidden rounded-3xl border-2 border-line bg-ink" style={{ aspectRatio: "16 / 9" }}>
        <Image src={img} alt="" fill priority sizes="(max-width: 900px) 100vw, 800px" className="incident-bg object-cover" />
        {/* 흙먼지 */}
        {[0, 1, 2, 3, 4].map((k) => (
          <span key={`d${k}`} className={`incident-dust incident-dust-${k}`} aria-hidden />
        ))}
        {/* 흩날리는 글자 조각 */}
        {incident.bits.map((b, k) => (
          <span key={`b${k}`} className={`incident-bit incident-bit-${k}`} aria-hidden>
            {b}
          </span>
        ))}
        {/* 범인이 휙! */}
        <span className="incident-actor absolute bottom-[6%] left-0 block h-[48%] aspect-square" aria-hidden>
          {actor ? (
            <Image src={actor.img} alt="" fill sizes="300px" className="object-contain drop-shadow-lg" />
          ) : (
            <span className="flex h-full items-center justify-center text-[5rem]">{incident.flyer}</span>
          )}
        </span>
        {/* 소리 글자 */}
        <p className="incident-boom absolute inset-0 flex items-center justify-center">
          <span>{incident.boom}</span>
        </p>
      </div>
      <p className="incident-text bubble-text mt-5 wide:mt-0 wide:self-end rounded-3xl bg-card px-6 py-4 text-center text-xl leading-relaxed">
        {phrases(incident.text)}
      </p>
      <div className="incident-next mt-6 text-right wide:mt-4 wide:self-start">
        <button className="btn" onClick={onNext}>
          <Ico i="🏃">{incident.button}</Ico>
        </button>
      </div>
    </section>
  );
}
