"use client";

// ─────────────────────────────────────────────────────────────
// 소리 한곳 모음: 배경음악(components/Music.tsx)과 효과음이 같은 스피커·같은 켜기/끄기를 씀.
// 소리 파일 없이 브라우저가 직접 만듭니다. 태블릿은 화면을 한 번 누른 뒤부터 소리가 나요.
// ─────────────────────────────────────────────────────────────

const KEY = "dd_music"; // 예전 이름 그대로 (이미 꺼 둔 기기는 계속 꺼짐)
const SFX_VOLUME = 0.22;

let ctx: AudioContext | null = null;
let sfxBus: GainNode | null = null;

/** 스피커 준비 (처음 부를 때 만들고, 멈춰 있으면 깨움) */
export function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return null;
    }
    sfxBus = ctx.createGain();
    sfxBus.gain.value = SFX_VOLUME;
    sfxBus.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function soundOn() {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(KEY) !== "off";
}

export function setSoundOn(on: boolean) {
  localStorage.setItem(KEY, on ? "on" : "off");
  window.dispatchEvent(new Event("dd-sound"));
}

const NOTE = (n: number) => 440 * 2 ** ((n - 69) / 12); // MIDI 번호 → 주파수

/** 짧은 음 하나 */
function beep(c: AudioContext, midi: number, at: number, len: number, type: OscillatorType = "triangle", vol = 1, slideTo?: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(NOTE(midi), at);
  if (slideTo !== undefined) o.frequency.exponentialRampToValueAtTime(NOTE(slideTo), at + len);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(sfxBus!);
  o.start(at);
  o.stop(at + len + 0.05);
}

/** 쉭 (종이 넘기는 바람 소리) */
function swish(c: AudioContext, at: number, len = 0.18, vol = 0.5) {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * len), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * Math.sin((Math.PI * k) / d.length);
  const src = c.createBufferSource();
  const bp = c.createBiquadFilter();
  const g = c.createGain();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(1200, at);
  bp.frequency.exponentialRampToValueAtTime(4000, at + len);
  g.gain.value = vol;
  src.buffer = buf;
  src.connect(bp).connect(g).connect(sfxBus!);
  src.start(at);
}

/** 쿵/와장창 같은 짧은 잡음 덩어리 (낮게 깔리면 쿵, 높으면 와장창) */
function thud(c: AudioContext, at: number, len: number, freq: number, vol: number) {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * len), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / d.length) ** 2;
  const src = c.createBufferSource();
  const lp = c.createBiquadFilter();
  const g = c.createGain();
  lp.type = "lowpass";
  lp.frequency.value = freq;
  g.gain.value = vol;
  src.buffer = buf;
  src.connect(lp).connect(g).connect(sfxBus!);
  src.start(at);
}

const SOUNDS = {
  /** 우당탕! 쿵-쿵-와장창 (사건 발생) */
  crash(c: AudioContext, t: number) {
    thud(c, t, 0.25, 260, 1.6);
    beep(c, 40, t, 0.25, "sine", 0.9, 33);
    thud(c, t + 0.16, 0.22, 420, 1.3);
    beep(c, 45, t + 0.16, 0.2, "sine", 0.7, 36);
    thud(c, t + 0.34, 0.5, 5200, 0.9);
    [96, 91, 98, 93].forEach((m, i) => beep(c, m, t + 0.36 + i * 0.05, 0.12, "triangle", 0.18));
  },
  /** 연필로 사각사각 (짧게) */
  write(c: AudioContext, t: number) {
    swish(c, t, 0.05, 0.22);
  },
  /** 단어가 목록에 쏙 쌓일 때: 톡 */
  stack(c: AudioContext, t: number) {
    beep(c, 67, t, 0.1, "sine", 0.6, 79);
    beep(c, 50, t, 0.12, "triangle", 0.4);
  },
  /** 장소 도착: 두-둥! (살짝 수상한 낮은 두 음) */
  arrive(c: AudioContext, t: number) {
    beep(c, 45, t, 0.28, "triangle", 0.9);
    beep(c, 57, t, 0.28, "sine", 0.35);
    beep(c, 44, t + 0.3, 0.55, "triangle", 0.9);
    beep(c, 56, t + 0.3, 0.55, "sine", 0.35);
  },
  /** 깡깡단 등장: 뿅! */
  pop(c: AudioContext, t: number) {
    beep(c, 72, t, 0.16, "square", 0.25, 84);
    beep(c, 84, t + 0.08, 0.12, "triangle", 0.5);
  },
  /** 정답: 딩동! */
  correct(c: AudioContext, t: number) {
    beep(c, 79, t, 0.22, "triangle", 0.9);
    beep(c, 84, t + 0.12, 0.4, "triangle", 0.9);
    beep(c, 91, t + 0.12, 0.35, "sine", 0.25);
  },
  /** 오답: 뿌잉 (낮게 미끄러지는 귀여운 소리) */
  wrong(c: AudioContext, t: number) {
    beep(c, 62, t, 0.32, "triangle", 0.6, 55);
  },
  /** 별햄이 힌트: 반짝✨ */
  hint(c: AudioContext, t: number) {
    [88, 91, 95, 100].forEach((m, i) => beep(c, m, t + i * 0.06, 0.25, "sine", 0.35));
  },
  /** 카드 넘기기: 쉭 */
  flip(c: AudioContext, t: number) {
    swish(c, t);
  },
  /** 수사 완료: 짧은 축하 팡파르 */
  finish(c: AudioContext, t: number) {
    const seq: [number, number, number][] = [
      [72, 0, 0.14], [76, 0.12, 0.14], [79, 0.24, 0.14], [84, 0.36, 0.5],
      [79, 0.62, 0.12], [84, 0.74, 0.7],
    ];
    seq.forEach(([m, d, l]) => beep(c, m, t + d, l, "triangle", 0.8));
    beep(c, 48, t + 0.36, 0.5, "sine", 0.6);
    beep(c, 43, t + 0.74, 0.8, "sine", 0.6);
    [96, 100, 103].forEach((m, i) => beep(c, m, t + 0.8 + i * 0.07, 0.3, "sine", 0.2));
  },
};

export type Sfx = keyof typeof SOUNDS;

/** 효과음 내기 (소리를 꺼 뒀으면 조용히) */
export function sfx(name: Sfx, delay = 0) {
  if (!soundOn()) return;
  const c = audio();
  if (!c || !sfxBus) return;
  try {
    SOUNDS[name](c, c.currentTime + 0.02 + delay);
  } catch {
    // 소리는 덤: 실패해도 공부 화면은 그대로
  }
}
