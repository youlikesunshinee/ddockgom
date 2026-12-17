import Image from "next/image";
import FinishSound from "./FinishSound";

// 수사 완료 축하: 선생님 그림(머리에 별햄이를 얹은 똑곰이)이 통통 뛰며 반겨 주고, 둘레에 별·색종이가 반짝
const BITS = [
  { x: 8, y: 18, c: "#f6c445", s: 18, d: 0, star: true },
  { x: 90, y: 12, c: "#f6c445", s: 22, d: 0.4, star: true },
  { x: 18, y: 70, c: "#f08fa8", s: 10, d: 0.8 },
  { x: 82, y: 64, c: "#7cbf8a", s: 12, d: 0.2 },
  { x: 30, y: 6, c: "#6f9bd8", s: 9, d: 1.1 },
  { x: 70, y: 4, c: "#f08fa8", s: 9, d: 0.6 },
  { x: 4, y: 46, c: "#6f9bd8", s: 14, d: 1.3, star: true },
  { x: 96, y: 40, c: "#f08fa8", s: 14, d: 0.9, star: true },
  { x: 50, y: 0, c: "#f6c445", s: 12, d: 1.5, star: true },
];

export default function Celebrate() {
  return (
    <div className="celebrate relative mx-auto h-44 w-80" aria-hidden>
      <FinishSound />
      {BITS.map((b, i) => (
        <span
          key={i}
          className="celebrate-bit absolute"
          style={{ left: `${b.x}%`, top: `${b.y}%`, animationDelay: `${b.d}s`, color: b.c, fontSize: b.s }}
        >
          {b.star ? "★" : "●"}
        </span>
      ))}
      {/* 똑곰이 그림 머리 위에 별햄이가 이미 있어서 똑곰이 하나만 */}
      <span className="celebrate-hop absolute bottom-0 left-1/2 -ml-20 block h-40 w-40">
        <Image src="/art/bear.png" alt="" fill sizes="320px" className="object-contain" priority />
      </span>
    </div>
  );
}
