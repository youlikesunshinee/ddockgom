import type { Metadata, Viewport } from "next";
import { Jua } from "next/font/google";
import "./globals.css";

// 제목용 둥근 손글씨 느낌 글꼴 (무료, 구글 폰트). 한글은 필요한 글자 조각만 받아 옴
const jua = Jua({ weight: "400", subsets: ["latin"], preload: false, display: "swap", variable: "--font-jua" });

export const metadata: Metadata = {
  title: "똑똑아침말",
  description: "매일 아침 5~10분, 필수 어휘 1,200개로 어휘력·문해력을 키우는 AI 튜터",
  appleWebApp: { capable: true, title: "똑똑아침말" },
};

export const viewport: Viewport = {
  themeColor: "#fbf6ea",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${jua.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
