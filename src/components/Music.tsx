"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

// ─────────────────────────────────────────────────────────────
// 배경음악: 파일 없이 브라우저가 직접 연주하는 "살금살금 탐정" 곡 (직접 작곡, 8마디 반복)
// 시작 화면·시작 이야기에서만 나오고, 공부 화면에서는 꺼집니다.
// 태블릿은 화면을 한 번 누른 뒤에야 소리를 낼 수 있어서, 첫 터치에 시작합니다.
// 오른쪽 위 🔊/🔇 버튼 (기기마다 기억)
// ─────────────────────────────────────────────────────────────

const PAGES = ["/login", "/story"];
const KEY = "dd_music";
const BPM = 104;
const EIGHTH = 60 / BPM / 2;
const VOLUME = 0.13;

// 음 이름 → 주파수
const NOTE: Record<string, number> = {};
["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"].forEach((n, i) => {
  for (let o = 2; o <= 6; o++) NOTE[`${n}${o}`] = 440 * 2 ** ((i - 9) / 12 + (o - 4));
});

// 멜로디: 한 마디 = 8분음표 8칸, "-" = 쉼표
const MELODY = [
  "E5 - G5 - A5 G5 E5 -",
  "C5 - E5 - D5 C5 A4 -",
  "F5 - A5 - G5 F5 D5 -",
  "B4 - D5 - G5 - - -",
  "E5 G5 A5 C6 A5 G5 E5 -",
  "D5 E5 C5 - A4 - C5 -",
  "D5 - F5 - A5 G5 F5 D5",
  "G4 - B4 - D5 - - -",
].map((bar) => bar.split(" "));
// 마디마다 [밑음, 5도] → 살금살금 걷는 베이스
const BASS: [string, string][] = [
  ["C3", "G2"], ["A2", "E3"], ["F2", "C3"], ["G2", "D3"],
  ["C3", "G2"], ["A2", "E3"], ["D3", "A2"], ["G2", "D3"],
];

export default function Music() {
  const path = usePathname();
  const here = PAGES.includes(path);
  const [on, setOn] = useState(true);
  const ctx = useRef<AudioContext | null>(null);
  const master = useRef<GainNode | null>(null);
  const timer = useRef<number | null>(null);
  const step = useRef(0);
  const nextAt = useRef(0);

  useEffect(() => {
    // 저장해 둔 설정 읽기 (처음엔 켜짐)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOn(localStorage.getItem(KEY) !== "off");
  }, []);

  const tone = useCallback((freq: number, at: number, len: number, type: OscillatorType, vol: number) => {
    const c = ctx.current!;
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

  const tick = useCallback((at: number) => {
    const c = ctx.current!;
    const s = step.current;
    const bar = Math.floor(s / 8) % 8;
    const i = s % 8;
    const m = MELODY[bar][i];
    if (m !== "-") tone(NOTE[m], at, EIGHTH * 1.6, "triangle", 0.5);
    // 베이스: 한 박(8분 2칸)마다 짧게 톡
    if (i % 2 === 0) tone(NOTE[BASS[bar][(i / 2) % 2]], at, EIGHTH * 0.9, "sine", 0.55);
    // 살짝 찰랑이는 소리 (2·4박)
    if (i === 2 || i === 6) {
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
    step.current = s + 1;
  }, [tone]);

  const stop = useCallback(() => {
    if (timer.current) window.clearInterval(timer.current);
    timer.current = null;
    const c = ctx.current;
    if (c && master.current) master.current.gain.setTargetAtTime(0, c.currentTime, 0.15);
  }, []);

  const start = useCallback(async () => {
    if (!ctx.current) {
      ctx.current = new AudioContext();
      master.current = ctx.current.createGain();
      master.current.connect(ctx.current.destination);
    }
    const c = ctx.current;
    if (c.state === "suspended") await c.resume();
    if (timer.current) return;
    master.current!.gain.cancelScheduledValues(c.currentTime);
    master.current!.gain.setTargetAtTime(VOLUME, c.currentTime, 0.3);
    nextAt.current = c.currentTime + 0.1;
    // 조금씩 앞서서 예약 (화면이 바빠도 박자가 안 밀리게)
    timer.current = window.setInterval(() => {
      while (nextAt.current < c.currentTime + 0.25) {
        tick(nextAt.current);
        nextAt.current += EIGHTH;
      }
    }, 50);
  }, [tick]);

  // 이 화면이고 켜져 있으면: 첫 터치(또는 지금 바로) 시작
  useEffect(() => {
    if (!here || !on) {
      stop();
      return;
    }
    const go = () => void start();
    if (ctx.current && ctx.current.state === "running") go();
    window.addEventListener("pointerdown", go, { once: true });
    window.addEventListener("keydown", go, { once: true });
    return () => {
      window.removeEventListener("pointerdown", go);
      window.removeEventListener("keydown", go);
    };
  }, [here, on, start, stop]);

  // 화면을 떠나면 끔
  useEffect(() => () => stop(), [stop]);

  if (!here) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        const next = !on;
        localStorage.setItem(KEY, next ? "on" : "off");
        setOn(next);
        if (next) void start();
      }}
      aria-label={on ? "배경음악 끄기" : "배경음악 켜기"}
      className="fixed top-3 right-3 z-40 rounded-full bg-paper/95 px-3 py-1.5 text-lg shadow-md"
    >
      {on ? "🔊" : "🔇"}
    </button>
  );
}
