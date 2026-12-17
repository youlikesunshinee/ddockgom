import Link from "next/link";

export const metadata = { title: "바로가기 만들기 · 똑똑아침말" };

// 첫 접속 안내 (PRD 6.2). 그림은 나중에 실제 탭 화면 캡처로 바꿉니다.
const steps = [
  { icon: "⋮", text: "화면 오른쪽 위(또는 아래)의 점 세 개 메뉴를 눌러요." },
  { icon: "➕", text: "‘홈 화면에 추가’ 또는 ‘앱 설치’를 눌러요." },
  { icon: "✅", text: "‘추가’를 누르면 바탕화면에 똑똑아침말 아이콘이 생겨요." },
  { icon: "🐻", text: "내일부터는 아이콘만 누르면 바로 오늘의 수사가 열려요!" },
];

export default function InstallPage() {
  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-6 py-10">
      <h1 className="mb-6 text-2xl font-bold">홈 화면에 바로가기 만들기</h1>
      <ol className="flex flex-col gap-4">
        {steps.map((s, i) => (
          <li key={i} className="flex items-center gap-4 rounded-2xl bg-card p-5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-bear text-2xl font-bold">
              {s.icon}
            </span>
            <span>
              <b>{i + 1}.</b> {s.text}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-10 text-center">
        <Link href="/login" className="btn">
          🏠 들어가기 화면으로
        </Link>
      </p>
    </main>
  );
}
