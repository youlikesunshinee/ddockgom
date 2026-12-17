import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { storeReady } from "@/lib/store";
import { getCurrentStudent } from "@/lib/auth";
import SetupNotice from "@/components/SetupNotice";
import LoginStart from "./LoginForm";

export const metadata = { title: "들어가기 · 똑똑아침말" };

// 제목 글자마다 다른 색 (참조 시안처럼 알록달록)
const TITLE: [string, string, string][] = [
  // [글자, 글자색, 진한 테두리색]
  ["똑", "#ef7b93", "#b8465e"],
  ["똑", "#f5a85a", "#b86d22"],
  ["아", "#5dbba9", "#2e7f70"],
  ["침", "#6f95dc", "#3a5ea3"],
  ["말", "#82bd5f", "#4b8030"],
];

// 시작 화면: 탐정 마을 그림을 화면 가득 → "탐정 출입증"을 누르면 로그인 팝업
export default async function LoginPage() {
  if (!(await storeReady())) return <SetupNotice />;
  if (await getCurrentStudent()) redirect("/today");

  return (
    <main className="relative flex-1 overflow-clip bg-paper">
      <Image
        src="/art/start-village-robots.webp"
        alt=""
        fill
        priority
        sizes="250vw"
        className="object-cover object-[38%_100%]"
      />

      <div className="relative z-10 flex min-h-dvh flex-col items-center justify-between gap-6 px-5 pt-6 pb-10">
        <header className="flex flex-col items-center text-center">
          <span className="start-ribbon">단어 탐정 사무소</span>
          <h1 className="start-title mt-1" aria-label="똑똑아침말">
            {TITLE.map(([ch, color, dark], i) => (
              <span key={i} style={{ color, "--d": dark } as React.CSSProperties} aria-hidden>
                {ch}
              </span>
            ))}
          </h1>
          <p className="mt-1 rounded-full bg-paper/90 px-5 py-1 text-lg font-bold text-ink">
            오늘도 단어 단서를 찾으러 가 볼까요?
          </p>
        </header>

        {/* 친구들 발밑(시냇물·길) 아래쪽 가운데. 바로가기 안내는 구석에 작게 */}
        <LoginStart />
      </div>
      <Link
        href="/install"
        className="absolute right-3 bottom-3 z-10 rounded-full bg-paper/95 px-3 py-0.5 text-sm text-coat underline underline-offset-4"
      >
        홈 화면에 바로가기 만드는 방법
      </Link>
    </main>
  );
}
