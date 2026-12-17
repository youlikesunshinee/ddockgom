"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { sfx } from "@/lib/sound";
import Ico from "@/components/Ico";
import type { Place } from "@/lib/places";
import { phrases } from "@/components/Phrases";
import { Bubble } from "./parts";

/**
 * 도착 장면: 마을 장소에 가서 이상한 일을 발견 → 깡깡단 등장 → 버튼 누르면 문제 시작.
 * 그날 처음 들어올 때만 (이어 풀기면 바로 문제로).
 */
export default function PlaceIntro({
  place,
  agent,
  show,
  children,
}: {
  place: Place;
  agent: { name: string; img: string; enter: string };
  show: boolean;
  children: React.ReactNode;
}) {
  const [started, setStarted] = useState(!show);

  // 도착하면 두-둥, 깡깡단이 나타날 때(그림 애니메이션 0.9초) 뿅
  useEffect(() => {
    if (started) return;
    sfx("arrive");
    sfx("pop", 0.95);
  }, [started]);

  if (started) return <>{children}</>;

  return (
    <section className="place-intro">
      <p className="mb-3 text-center text-lg font-bold text-ink-soft">📍 {place.name}</p>
      <div className="relative w-full overflow-hidden rounded-3xl border-2 border-line bg-paper" style={{ aspectRatio: "16 / 9" }}>
        <Image src={place.img} alt={place.name} fill priority sizes="(max-width: 900px) 100vw, 800px" className="object-cover" />
        {/* 깡깡단이 장소 안에 불쑥 나타남 */}
        <span className="place-agent absolute right-[4%] bottom-[2%] block h-[58%] aspect-square">
          <Image src={agent.img} alt={agent.name} fill sizes="400px" className="object-contain drop-shadow-lg" />
        </span>
      </div>
      <p className="bubble-text mt-5 rounded-3xl bg-card px-6 py-4 text-center text-xl leading-relaxed">{phrases(place.arrive)}</p>
      <div className="place-agent-line mt-4">
        <Bubble img={agent.img} name={agent.name}>
          {agent.enter}
        </Bubble>
      </div>
      <div className="mt-6 text-right">
        <button className="btn" onClick={() => setStarted(true)}>
          <Ico i="🔍">단서 찾으러 가기!</Ico>
        </button>
      </div>
    </section>
  );
}
