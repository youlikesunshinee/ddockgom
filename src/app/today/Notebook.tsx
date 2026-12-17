import Image from "next/image";

/** 반 칸(두 줄 나란히)에 들어가지 않는 긴 말: 한 줄을 통째로 씀 */
const long = (w: string) => w.length > 4;

/**
 * 수사 수첩 한 쪽: 수첩 그림 오른쪽 줄 위에 이번 주 되찾은 단어 8개 (PRD 6.10).
 * 학년·주차는 주아, 단어는 고운돋움 (선생님이 고름). 글자 크기는 수첩 그림 너비에 맞춰(cqw) 어느 화면에서나 같은 모양.
 * 속담처럼 긴 말은 잘리지 않고 다음 줄로 이어 쓰고, 줄이 많아지면 글씨를 조금 줄여 수첩 칸(돋보기 그림 위) 안에 넣음.
 */
export default function Notebook({
  title,
  words,
  font,
  titleFont,
}: {
  title: string;
  words: string[];
  /** 글꼴 비교용 (단어 / 학년·주차) */
  font?: string;
  titleFont?: string;
}) {
  const ROOM = 17.5; // 단어가 들어갈 높이 (그림 너비의 %)
  const lines = (size: number) => {
    const perLine = Math.max(4, Math.floor(33 / size) - 1); // 한 줄에 들어가는 글자 수 (✔ 자리 빼고)
    return Math.ceil(words.filter((w) => !long(w)).length / 2) + words.filter(long).reduce((n, w) => n + Math.ceil(w.length / perLine), 0);
  };
  // 줄이 많으면 줄 간격(1.6 → 1.3)부터 좁히고, 그래도 넘치면 글씨를 조금씩 줄임
  let size = 2.6; // 단어 글씨 (그림 너비의 %)
  while (size > 1.8 && lines(size) * 1.3 * size > ROOM) size -= 0.1;
  const LH = Math.min(1.6, Math.max(1.3, ROOM / (lines(size) * size)));

  return (
    <figure className="relative w-full overflow-hidden rounded-3xl" style={{ aspectRatio: "1344 / 756", containerType: "inline-size" }}>
      <Image src="/art/notebook.png" alt="수사 수첩" fill sizes="(max-width: 900px) 100vw, 900px" className="object-cover" />
      {/* 오른쪽 쪽의 줄 부분 (그림 기준 위치) */}
      <figcaption className="absolute flex flex-col text-ink" style={{ left: "55.5%", top: "35%", width: "33.5%", height: "37%" }}>
        <p className="notebook-title mb-[1.5%] text-center" style={{ fontSize: "2.5cqw", ...(titleFont ? { fontFamily: titleFont } : {}) }}>
          {title}
        </p>
        <ol
          className="grid grid-flow-row-dense grid-cols-2 content-start gap-x-[1.2cqw]"
          style={{ fontSize: `${size.toFixed(2)}cqw`, lineHeight: LH }}
        >
          {words.map((w, i) => (
            <li key={i} className={`notebook-word ${long(w) ? "col-span-2" : "truncate"}`} title={w} style={font ? { fontFamily: font } : undefined}>
              <span className="notebook-check">✔</span> {w}
            </li>
          ))}
        </ol>
      </figcaption>
    </figure>
  );
}
