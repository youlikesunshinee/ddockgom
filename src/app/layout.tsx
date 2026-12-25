import type { Metadata, Viewport } from "next";
import { Gowun_Dodum, Hi_Melody, Jua } from "next/font/google";
import "./globals.css";
import ScreenReady from "@/components/ScreenReady";
import Music from "@/components/Music";

// 제목용 둥근 손글씨 느낌 글꼴 (무료, 구글 폰트). 한글은 필요한 글자 조각만 받아 옴
const jua = Jua({ weight: "400", subsets: ["latin"], preload: false, display: "swap", variable: "--font-jua" });
// 학생 별명용 손글씨 글꼴 (선생님이 고른 8번 하이멜로디)
const nickFont = Hi_Melody({ weight: "400", subsets: ["latin"], preload: false, display: "swap", variable: "--font-nick" });
// 수사 수첩 단어 글꼴 (선생님이 고른 12번 고운돋움)
const noteFont = Gowun_Dodum({ weight: "400", subsets: ["latin"], preload: false, display: "swap", variable: "--font-note" });

export const metadata: Metadata = {
  title: "똑똑아침말",
  description: "매일 아침 5~10분, 필수 어휘 1,200개로 어휘력·문해력을 키우는 AI 튜터",
  appleWebApp: { capable: true, title: "똑똑아침말" },
  // 링크를 보낼 때 미리보기 (그림은 opengraph-image.tsx)
  metadataBase: new URL("https://ddockgom.vercel.app"),
  openGraph: {
    title: "똑똑아침말 · 단어 탐정 사무소",
    description: "똑곰이와 함께 매일 아침 단어 단서를 찾아요! 어휘력·문해력을 키우는 AI 단어 탐정 놀이",
    siteName: "똑똑아침말",
    locale: "ko_KR",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#fbf6ea",
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-visual", // 자판이 올라와도 화면 배치는 그대로
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${jua.variable} ${nickFont.variable} ${noteFont.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        {/* 시작 화면·시작 이야기 배경음악 (첫 터치부터, 오른쪽 위 버튼으로 끄기) */}
        <Music />
        <ScreenReady />
      </body>
    </html>
  );
}
