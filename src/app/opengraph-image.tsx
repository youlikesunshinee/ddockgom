import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

// 링크 미리보기 그림 (카톡·밴드 등에 주소를 보내면 나오는 그림)
// 배경: 로봇 친구들 마을 그림 (scripts/make-brand-images.mjs 로 만든 og-bg.jpg) + 시작 화면 같은 제목 글씨
export const alt = "똑똑아침말 · 단어 탐정 사무소";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const TITLE: [string, string, string][] = [
  ["똑", "#ef7b93", "#b8465e"],
  ["똑", "#f5a85a", "#b86d22"],
  ["아", "#5dbba9", "#2e7f70"],
  ["침", "#6f95dc", "#3a5ea3"],
  ["말", "#82bd5f", "#4b8030"],
];
const TEXT = "똑똑아침말단어탐정사무소오늘도단서를찾으러가볼까요?";

/** 제목 글꼴(주아)을 필요한 글자만 받아 옴 */
async function jua(): Promise<ArrayBuffer> {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Jua&text=${encodeURIComponent(TEXT)}`)).text();
  const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
  if (!url) throw new Error("글꼴을 받지 못했어요");
  return (await fetch(url)).arrayBuffer();
}

/** 흰 테두리 (그림 위에서도 잘 보이게) */
const outline = (w: number, c: string) =>
  [
    [w, 0], [-w, 0], [0, w], [0, -w], [w, w], [-w, -w], [w, -w], [-w, w],
  ]
    .map(([x, y]) => `${x}px ${y}px 0 ${c}`)
    .join(", ");

export default async function OpengraphImage() {
  const bg = await readFile(path.join(process.cwd(), "src", "app", "og-bg.jpg"));
  const src = `data:image/jpeg;base64,${bg.toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", fontFamily: "Jua" }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={src} width={1200} height={630} style={{ position: "absolute", top: 0, left: 0 }} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%", paddingTop: 22 }}>
          <div
            style={{
              display: "flex",
              background: "#f6e3bd",
              border: "4px solid #c99a62",
              borderRadius: 14,
              padding: "4px 26px",
              fontSize: 34,
              color: "#7a4b22",
            }}
          >
            단어 탐정 사무소
          </div>
          <div style={{ display: "flex", fontSize: 128, lineHeight: 1.1, marginTop: 2 }}>
            {TITLE.map(([ch, color, dark], i) => (
              <span
                key={i}
                style={{
                  color,
                  transform: `rotate(${i % 2 ? 3 : -3}deg)`,
                  textShadow: `${outline(4, dark)}, ${outline(10, "#ffffff")}, 0 14px 0 rgba(90,60,30,0.35)`,
                }}
              >
                {ch}
              </span>
            ))}
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 6,
              background: "rgba(255,255,255,0.92)",
              borderRadius: 999,
              padding: "6px 28px",
              fontSize: 34,
              color: "#5b4636",
            }}
          >
            오늘도 단어 단서를 찾으러 가 볼까요?
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Jua", data: await jua(), style: "normal", weight: 400 }] },
  );
}
