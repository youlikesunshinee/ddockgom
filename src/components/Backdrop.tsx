import Image from "next/image";

/**
 * 문제 푸는 화면 뒤 배경: 선생님 그림(탐정 마을)을 흐리고 옅게 깔아서 빈 곳을 채움.
 * 가운데 글 영역은 종이색을 더 진하게 덮어 글이 잘 읽히게.
 */
export default function Backdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      <Image
        src="/art/start-village.webp"
        alt=""
        fill
        sizes="100vw"
        className="scale-105 object-cover object-bottom opacity-60 blur-[2px]"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 75% at 50% 42%, rgb(251 246 234 / 0.92) 0%, rgb(251 246 234 / 0.8) 55%, rgb(251 246 234 / 0.35) 100%)",
        }}
      />
    </div>
  );
}
