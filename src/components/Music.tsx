"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { audio, setSoundOn, soundOn } from "@/lib/sound";

// ─────────────────────────────────────────────────────────────
// 배경음악: 파일 없이 브라우저가 직접 연주하는 곡 두 개 (직접 작곡, 8마디 반복)
//  · 살금살금 탐정 (시작 화면·시작 이야기)
//  · 잔잔한 수사 노트 (실력 확인·문제 화면·수사 수첩, 집중 방해 안 되게 아주 작게)
// 태블릿은 화면을 한 번 누른 뒤에야 소리를 낼 수 있어서, 첫 터치에 시작합니다.
// 🔊/🔇 버튼 하나로 배경음악과 효과음을 같이 끄고 켬 (기기마다 기억)
// ─────────────────────────────────────────────────────────────

type Song = {
  bpm: number;
  volume: number;
  melody: string[][];
  bass: [string, string][];
  lead: OscillatorType;
  hat: boolean;
};

const bars = (s: string[]) => s.map((b) => b.split(" "));

const THEME: Song = {
  bpm: 104,
  volume: 0.13,
  lead: "triangle",
  hat: true,
  melody: bars([
    "E5 - G5 - A5 G5 E5 -",
    "C5 - E5 - D5 C5 A4 -",
    "F5 - A5 - G5 F5 D5 -",
    "B4 - D5 - G5 - - -",
    "E5 G5 A5 C6 A5 G5 E5 -",
    "D5 E5 C5 - A4 - C5 -",
    "D5 - F5 - A5 G5 F5 D5",
    "G4 - B4 - D5 - - -",
  ]),
  bass: [["C3", "G2"], ["A2", "E3"], ["F2", "C3"], ["G2", "D3"], ["C3", "G2"], ["A2", "E3"], ["D3", "A2"], ["G2", "D3"]],
};

// 문제 풀 때: 느리고 부드럽게 (F - C - Dm - B♭ - F - Dm - C7 - F)
const QUIZ: Song = {
  bpm: 80,
  volume: 0.07,
  lead: "sine",
  hat: false,
  melody: bars([
    "A4 - - C5 - - A4 -",
    "G4 - - - E4 - - -",
    "F4 - - A4 - - C5 -",
    "D5 - - - - - - -",
    "C5 - - A4 - - G4 -",
    "F4 - - - D4 - - -",
    "E4 - - G4 - - A#4 -",
    "A4 - - - - - - -",
  ]),
  bass: [["F2", "C3"], ["C3", "G2"], ["D3", "A2"], ["A#2", "F2"], ["F2", "C3"], ["D3", "A2"], ["C3", "G2"], ["F2", "C3"]],
};

function songFor(path: string): Song | null {
  if (path === "/login" || path === "/story") return THEME;
  if (path === "/today" || path === "/check" || path === "/notebook") return QUIZ;
  return null;
}

// 음 이름 → 주파수
const NOTE: Record<string, number> = {};
["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"].forEach((n, i) => {
  for (let o = 2; o <= 6; o++) NOTE[`${n}${o}`] = 440 * 2 ** ((i - 9) / 12 + (o - 4));
});

export default function Music() {
  const path = usePathname();
  const song = songFor(path);
  const [on, setOn] = useState(true);
  const master = useRef<GainNode | null>(null);
  const timer = useRef<number | null>(null);
  const playing = useRef<Song | null>(null);
  const step = useRef(0);
  const nextAt = useRef(0);

  useEffect(() => {
    // 저장해 둔 설정 읽기 (처음엔 켜짐) + 다른 곳에서 바꾸면 따라감
    const read = () => setOn(soundOn());
    read();
    window.addEventListener("dd-sound", read);
    return () => window.removeEventListener("dd-sound", read);
  }, []);

  const tone = useCallback((c: AudioContext, freq: number, at: number, len: number, type: OscillatorType, vol: number) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(master.current!);
    o.start(at);
    o.stop(at + len + 0.05);
  }, []);

  const tick = useCallback(
    (c: AudioContext, s: Song, at: number) => {
      const eighth = 60 / s.bpm / 2;
      const n = step.current;
      const bar = Math.floor(n / 8) % 8;
      const i = n % 8;
      const m = s.melody[bar][i];
      if (m !== "-") tone(c, NOTE[m], at, eighth * (s.hat ? 1.6 : 2.6), s.lead, 0.5);
      // 베이스: 한 박(8분 2칸)마다 짧게 톡
      if (i % 2 === 0) tone(c, NOTE[s.bass[bar][(i / 2) % 2]], at, eighth * (s.hat ? 0.9 : 1.6), "sine", 0.55);
      // 살짝 찰랑이는 소리 (2·4박, 신나는 곡만)
      if (s.hat && (i === 2 || i === 6)) {
        const len = 0.05;
        const buf = c.createBuffer(1, Math.floor(c.sampleRate * len), c.sampleRate);
        const d = buf.getChannelData(0);
        for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / d.length);
        const src = c.createBufferSource();
        const hp = c.createBiquadFilter();
        const g = c.createGain();
        hp.type = "highpass";
        hp.frequency.value = 6000;
        g.gain.value = 0.18;
        src.buffer = buf;
        src.connect(hp).connect(g).connect(master.current!);
        src.start(at);
      }
      step.current = n + 1;
    },
    [tone],
  );

  const stop = useCallback(() => {
    if (timer.current) window.clearInterval(timer.current);
    timer.current = null;
    playing.current = null;
    const c = audio();
    if (c && master.current) master.current.gain.setTargetAtTime(0, c.currentTime, 0.15);
  }, []);

  const start = useCallback(
    async (s: Song) => {
      const c = audio();
      if (!c) return;
      if (!master.current) {
        master.current = c.createGain();
        master.current.gain.value = 0;
        master.current.connect(c.destination);
      }
      if (c.state === "suspended") await c.resume();
      if (timer.current && playing.current === s) return;
      if (timer.current) window.clearInterval(timer.current);
      playing.current = s;
      step.current = 0;
      master.current.gain.cancelScheduledValues(c.currentTime);
      master.current.gain.setTargetAtTime(s.volume, c.currentTime, 0.4);
      nextAt.current = c.currentTime + 0.1;
      const eighth = 60 / s.bpm / 2;
      // 조금씩 앞서서 예약 (화면이 바빠도 박자가 안 밀리게)
      timer.current = window.setInterval(() => {
        while (nextAt.current < c.currentTime + 0.25) {
          tick(c, s, nextAt.current);
          nextAt.current += eighth;
        }
      }, 50);
    },
    [tick],
  );

  // 곡이 있는 화면이고 켜져 있으면: 첫 터치(또는 지금 바로) 시작
  useEffect(() => {
    if (!song || !on) {
      stop();
      return;
    }
    const go = () => void start(song);
    if (audio()?.state === "running") go();
    window.addEventListener("pointerdown", go, { once: true });
    window.addEventListener("keydown", go, { once: true });
    return () => {
      window.removeEventListener("pointerdown", go);
      window.removeEventListener("keydown", go);
    };
  }, [song, on, start, stop]);

  // 화면을 떠나면 끔
  useEffect(() => () => stop(), [stop]);

  // 공부 화면은 머리줄의 🔊 소리 버튼(components/SoundToggle)을 씀. 시작 화면·이야기만 오른쪽 위 둥근 버튼
  if (song !== THEME) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        const next = !on;
        setSoundOn(next);
        if (next) void start(song);
      }}
      aria-label={on ? "소리 끄기" : "소리 켜기"}
      className="fixed top-3 right-3 z-40 rounded-full bg-paper/95 px-3 py-1.5 text-lg shadow-md"
    >
      {on ? "🔊" : "🔇"}
    </button>
  );
}
