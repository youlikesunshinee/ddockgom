import Image from "next/image";

/** 수사 수첩 한 쪽: 수첩 그림 오른쪽 줄 위에 이번 주 되찾은 단어 8개 (PRD 6.10) */
export default function Notebook({ title, words }: { title: string; words: string[] }) {
  return (
    <figure className="relative w-full overflow-hidden rounded-3xl" style={{ aspectRatio: "1344 / 756" }}>
      <Image src="/art/notebook.png" alt="수사 수첩" fill sizes="(max-width: 900px) 100vw, 900px" className="object-cover" />
      {/* 오른쪽 쪽의 줄 부분 (그림 기준 위치) */}
      <figcaption
        className="absolute flex flex-col text-ink"
        style={{ left: "55.5%", top: "35.5%", width: "33.5%", height: "36%" }}
      >
        <p className="mb-[2%] text-center font-bold text-coat" style={{ fontSize: "clamp(12px, 2.1vw, 20px)" }}>
          {title}
        </p>
        <ol className="grid flex-1 grid-cols-2 content-start gap-x-3" style={{ fontSize: "clamp(12px, 2vw, 19px)" }}>
          {words.map((w, i) => (
            <li key={i} className="truncate leading-[2.05]">
              ✔ {w}
            </li>
          ))}
        </ol>
      </figcaption>
    </figure>
  );
}
