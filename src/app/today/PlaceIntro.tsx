"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { sfx } from "@/lib/sound";
import Ico from "@/components/Ico";
import type { Place } from "@/lib/places";
import { phrases } from "@/components/Phrases";
import { Bubble } from "./parts";
import IncidentScene from "./IncidentScene";
import { VILLAGE_STREET, type Incident } from "@/lib/incidents";

/**
 * 도착 장면: 마을 장소에 가서 이상한 일을 발견 → 깡깡단 등장 → 버튼 누르면 문제 시작.
 * 그날 처음 들어올 때만 (이어 풀기면 바로 문제로).
 */
export default function PlaceIntro({
  place,
  agent,
  incident,
  show,
  children,
}: {
  place: Place;
  agent: { name: string; img: string; enter: string };
  /** 장소에 가기 전 우당탕 사건 */
  incident: Incident;
  show: boolean;
  children: React.ReactNode;
}) {
  // 사건 → 장소 도착 → 문제
  const [phase, setPhase] = useState<"incident" | "arrive" | "go">(show ? "incident" : "go");

  // 도착하면 두-둥, 깡깡단이 나타날 때(그림 애니메이션 0.9초) 뿅
  useEffect(() => {
    if (phase !== "arrive") return;
    sfx("arrive");
    sfx("pop", 0.95);
  }, [phase]);

  if (phase === "go") return <>{children}</>;
  if (phase === "incident")
    return <IncidentScene incident={incident} img={VILLAGE_STREET} actor={agent} onNext={() => setPhase("arrive")} />;

  return (
    <section className="place-intro">
      <div className="wide:grid wide:grid-cols-[1.4fr_1fr] wide:items-center wide:gap-x-6">
      <div>
      <p className="mb-3 text-center text-lg font-bold text-ink-soft">📍 {place.name}</p>
      <div className="relative w-full overflow-hidden rounded-3xl border-2 border-line bg-paper" style={{ aspectRatio: "16 / 9" }}>
        <Image src={place.img} alt={place.name} fill priority sizes="(max-width: 900px) 100vw, 800px" className="object-cover" />
        {/* 깡깡단이 장소 안에 불쑥 나타남 */}
        <span className="place-agent absolute right-[4%] bottom-[2%] block h-[58%] aspect-square">
          <Image src={agent.img} alt={agent.name} fill sizes="400px" className="object-contain drop-shadow-lg" />
        </span>
      </div>
      </div>
      <div>
      <p className="bubble-text mt-5 wide:mt-0 rounded-3xl bg-card px-6 py-4 text-center text-xl leading-relaxed">{phrases(place.arrive)}</p>
      <div className="place-agent-line mt-4">
        <Bubble img={agent.img} name={agent.name}>
          {agent.enter}
        </Bubble>
      </div>
      <div className="mt-6 text-right">
        <button className="btn" onClick={() => setPhase("go")}>
          <Ico i="🔍">단서 찾으러 가기!</Ico>
        </button>
      </div>
      </div>
      </div>
    </section>
  );
}
