import type { MetadataRoute } from "next";

// "홈 화면에 추가" 를 위한 웹앱 설정 (PRD 11장)
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "똑똑아침말",
    short_name: "똑똑아침말",
    description: "매일 아침 5~10분, 단어 단서를 찾는 탐정 어휘 학습",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#fbf6ea",
    theme_color: "#fbf6ea",
    lang: "ko",
    icons: [
      // 선생님 그림 bear.png 에서 얼굴 부분을 잘라 만든 아이콘 (그림 목록.md 참고)
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
