import { requireTeacher } from "@/lib/auth";
import { store, storeReady } from "@/lib/store";
import SetupNotice from "@/components/SetupNotice";
import { DEFAULT_BANNED } from "@/lib/feedback";
import { addBanned, removeBanned } from "@/app/actions/teacher";
import TeacherNav from "../TeacherNav";

export const metadata = { title: "금지어 · 똑똑아침말" };

// 금지어 관리: 4단계 문장에서 AI 보다 먼저 걸러냅니다 (PRD 4장)
export default async function BannedPage() {
  if (!(await storeReady())) return <SetupNotice />;
  await requireTeacher();
  const words = await store().listBannedWords();

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8 text-base">
      <h1 className="mb-4 text-2xl font-bold">금지어</h1>
      <TeacherNav current="/teacher/banned" />

      <section className="mb-6 rounded-2xl bg-card p-6">
        <h2 className="mb-2 text-lg font-bold">선생님이 추가한 금지어</h2>
        <p className="mb-4 text-sm text-ink-soft">
          학생 문장에 이 말이 들어 있으면 AI 에게 보내지 않고 &ldquo;고운 말로 바꿔 보자&rdquo;고 안내하며, 학생 상세의 문장 기록에 ⚠ 표시가 남습니다. 띄어쓰기·문장부호를 넣어 피해도 걸립니다.
        </p>
        <form action={addBanned} className="mb-5 flex gap-2">
          <input name="word" maxLength={20} required placeholder="추가할 말" className="field max-w-xs" aria-label="추가할 금지어" />
          <button className="btn">추가</button>
        </form>
        {words.length === 0 ? (
          <p className="text-ink-soft">아직 없습니다.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {words.map((w) => (
              <li key={w} className="flex items-center gap-2 rounded-full bg-paper py-1 pl-4 pr-1">
                {w}
                <form action={removeBanned}>
                  <input type="hidden" name="word" value={w} />
                  <button className="rounded-full px-2 text-danger" aria-label={`${w} 지우기`}>
                    ✕
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="rounded-2xl bg-card p-6">
        <summary className="cursor-pointer font-bold">기본 금지어 ({DEFAULT_BANNED.length}개, 늘 적용)</summary>
        <p className="mt-3 text-ink-soft">{DEFAULT_BANNED.join(", ")}</p>
      </details>
    </main>
  );
}
