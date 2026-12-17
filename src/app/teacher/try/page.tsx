import Link from "next/link";
import { requireTeacher } from "@/lib/auth";
import { store, storeReady } from "@/lib/store";
import SetupNotice from "@/components/SetupNotice";
import TeacherNav from "../TeacherNav";
import TrySentence from "./TrySentence";

export const metadata = { title: "4단계 해 보기 · 똑똑아침말" };

// 선생님이 4단계(문장 만들기)를 직접 해 보는 곳. 학생 기록에는 남지 않음
export default async function TryPage({ searchParams }: PageProps<"/teacher/try">) {
  if (!(await storeReady())) return <SetupNotice />;
  await requireTeacher();
  const sp = await searchParams;
  const grade = Math.min(6, Math.max(1, Number(sp.grade) || 5));
  const vocab = await store().listVocab(grade);

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-8 text-base">
      <h1 className="mb-4 text-2xl font-bold">4단계 해 보기</h1>
      <TeacherNav current="/teacher/try" />
      <p className="mb-4 text-ink-soft">
        학생처럼 문장을 보내면 똑곰이·별햄이 조언이 나와요. 학생 기록에는 남지 않아요. 말풍선 아래에 AI 조언인지 기본 조언인지 표시돼요.
      </p>
      <nav className="mb-5 flex flex-wrap gap-2" aria-label="학년">
        {[1, 2, 3, 4, 5, 6].map((g) => (
          <Link
            key={g}
            href={`/teacher/try?grade=${g}`}
            className={`btn min-h-0 px-4 py-2 ${g === grade ? "" : "btn-soft"}`}
            aria-current={g === grade ? "page" : undefined}
          >
            {g}학년
          </Link>
        ))}
      </nav>
      <TrySentence key={grade} grade={grade} vocab={vocab.map((v) => ({ no: v.no, word: v.word, pos: v.pos, meaning: v.meaning }))} />
    </main>
  );
}
