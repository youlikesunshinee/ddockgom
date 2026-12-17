import Link from "next/link";

const LINKS = [
  ["/teacher", "현황판"],
  ["/teacher/content", "학습 내용 고치기"],
  ["/teacher/data", "학년별 미리보기"],
  ["/teacher/try", "4단계 해 보기"],
  ["/teacher/banned", "금지어"],
  ["/teacher/manage", "엑셀 · 새 학년도"],
] as const;

export default function TeacherNav({ current }: { current: string }) {
  return (
    <nav className="mb-6 flex flex-wrap gap-2" aria-label="교사 메뉴">
      {LINKS.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          className={`rounded-full px-4 py-2 font-bold ${href === current ? "bg-coat text-white" : "bg-card text-coat"}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
