"use client";

import { useEffect, useState } from "react";
import { audio, setSoundOn, soundOn } from "@/lib/sound";
import { IcoTile } from "./Ico";

/** 머리줄 소리 버튼 (배경음악 + 효과음 같이 끄고 켜기) */
export default function SoundToggle() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const read = () => setOn(soundOn());
    read();
    window.addEventListener("dd-sound", read);
    return () => window.removeEventListener("dd-sound", read);
  }, []);
  return (
    <button
      type="button"
      className="text-ink-soft"
      aria-label={on ? "소리 끄기" : "소리 켜기"}
      onClick={(e) => {
        e.stopPropagation();
        audio();
        setSoundOn(!on);
      }}
    >
      <IcoTile i={on ? "🔊" : "🔇"}>{on ? "소리" : "소리 꺼짐"}</IcoTile>
    </button>
  );
}
