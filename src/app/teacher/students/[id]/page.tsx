import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { store, storeReady } from "@/lib/store";
import SetupNotice from "@/components/SetupNotice";
import { recentAccuracy, WEEKS_PER_GRADE } from "@/lib/learning";
import { pct, rate, topWrong } from "@/lib/stats";
import { allowRediagnosis, renameStudent, resetPin, setGrade } from "@/app/actions/teacher";
import ResetButton from "../../ResetButton";
import TeacherNav from "../../TeacherNav";

export const metadata = { title: "학생 자세히 · 똑똑아침말" };

// 학생 상세 (PRD 6.9)
export default async function StudentPage({ params }: PageProps<"/teacher/students/[id]">) {
  if (!(await storeReady())) return <SetupNotice />;
  await requireTeacher();
  const { id } = await params;
  const st = store();
  const s = await st.getStudent(id);
  if (!s) notFound();

  const [recs, sentences, sets] = await Promise.all([
    st.listRecords({ studentId: id }),
    st.listSentenceRecords({ studentId: id }),
    st.listAllWeeklySets(id),
  ]);
  const recent = s.current_grade ? await recentAccuracy(id, s.current_grade) : null;
  const wrong = await topWrong(recs, 10);
  const weeksDone = sets.filter((w) => w.next_stage >= 6).length;
  const locked = s.locked_until && new Date(s.locked_until) > new Date();

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8 text-base">
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">
          {s.number}번 {s.nickname} {s.graduated && "🎓"}
        </h1>
        <Link href="/teacher" className="btn btn-soft">
          ← 현황판
        </Link>
      </header>
      <TeacherNav current="" />

      <section className="mb-6 grid gap-4 sm:grid-cols-4">
        <Stat label="지금 학년 · 주" value={s.current_grade ? `${s.current_grade}학년 · ${s.current_week}/${WEEKS_PER_GRADE}` : "진단 전"} />
        <Stat label="누적 정답률" value={pct(rate(recs))} />
        <Stat label="최근 4주 정답률" value={pct(recent)} />
        <Stat label="마친 주" value={`${weeksDone}주`} />
      </section>

      <section className="mb-6 rounded-2xl bg-card p-6">
        <h2 className="mb-3 text-lg font-bold">관리</h2>
        <div className="flex flex-wrap items-center gap-4">
          <form key={s.current_grade ?? 0} action={setGrade} className="flex items-center gap-2">
            <input type="hidden" name="id" value={s.id} />
            <select name="grade" defaultValue={s.current_grade ?? ""} className="rounded-lg border-2 border-line bg-white px-2 py-1.5" aria-label="학년">
              <option value="" disabled>
                진단 전
              </option>
              {[1, 2, 3, 4, 5, 6].map((g) => (
                <option key={g} value={g}>
                  {g}학년
                </option>
              ))}
            </select>
            <button className="btn btn-soft min-h-0 px-4 py-2">학년 바꾸기</button>
          </form>
          <form key={`n-${s.nickname}`} action={renameStudent} className="flex items-center gap-2">
            <input type="hidden" name="id" value={s.id} />
            <input
              name="nickname"
              defaultValue={s.nickname}
              maxLength={20}
              required
              aria-label="별명"
              className="w-36 rounded-lg border-2 border-line bg-white px-2 py-1.5"
            />
            <button className="btn btn-soft min-h-0 px-4 py-2">별명 바꾸기</button>
          </form>
          <form action={allowRediagnosis}>
            <input type="hidden" name="id" value={s.id} />
            <button className="btn btn-soft min-h-0 px-4 py-2" disabled={s.rediagnosis_allowed}>
              {s.rediagnosis_allowed ? "다시 진단 허락됨 (다음 접속 때)" : "다시 진단 허락"}
            </button>
          </form>
          <span>
            비밀번호: {!s.pin_hash ? "아직 안 정함" : locked ? <b className="text-danger">잠김(5분)</b> : "설정됨"}
          </span>
          {s.pin_hash && (
            <form action={resetPin}>
              <input type="hidden" name="id" value={s.id} />
              <ResetButton label={`${s.number}번 ${s.nickname}`} />
            </form>
          )}
        </div>
      </section>

      <div className="mb-6 grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl bg-card p-6">
          <h2 className="mb-3 text-lg font-bold">탐정 실력 확인 결과</h2>
          {s.diagnosis ? (
            <>
              <table className="w-full text-center">
                <thead>
                  <tr className="border-b-2 border-line">
                    {[1, 2, 3, 4, 5, 6].map((g) => (
                      <th key={g} className="py-1">
                        {g}학년
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    {[1, 2, 3, 4, 5, 6].map((g) => (
                      <td key={g} className="py-2">
                        {s.diagnosis!.scores[g] ?? "-"}/5
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
              <p className="mt-2 text-sm text-ink-soft">
                {s.diagnosis.assigned}학년부터 시작 · {new Date(s.diagnosis.at).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })}
              </p>
            </>
          ) : (
            <p className="text-ink-soft">아직 안 했습니다.</p>
          )}
        </section>

        <section className="rounded-2xl bg-card p-6">
          <h2 className="mb-3 text-lg font-bold">자주 틀린 단어</h2>
          {wrong.length === 0 ? (
            <p className="text-ink-soft">아직 없습니다.</p>
          ) : (
            <ol className="flex flex-wrap gap-2">
              {wrong.map((w) => (
                <li key={`${w.grade}-${w.no}`} className="rounded-xl bg-paper px-3 py-1.5">
                  <b>{w.word}</b> <span className="text-sm text-ink-soft">{w.n}회</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="rounded-2xl bg-card p-6">
        <h2 className="mb-3 text-lg font-bold">4단계 문장 기록</h2>
        {sentences.length === 0 ? (
          <p className="text-ink-soft">아직 없습니다.</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {sentences.map((r) => (
              <li key={r.id} className={`rounded-xl border-2 px-4 py-3 ${r.flagged ? "border-danger" : "border-line"}`}>
                <p className="mb-2 text-sm text-ink-soft">
                  {new Date(r.created_at).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })} · 단어:{" "}
                  {r.words.map((w) => w.word).join(", ")}
                  {r.flagged && <b className="ml-2 text-danger">⚠ 부적절한 표현 확인 필요</b>}
                  {r.used_fallback && <span className="ml-2">(기본 피드백 사용)</span>}
                </p>
                <ol className="flex flex-col gap-1">
                  {r.attempts.map((a, i) => (
                    <li key={i}>
                      {i + 1}. {a.passed ? "✅" : a.flagged ? "⚠" : "✏️"} {a.text}
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-card px-5 py-4">
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
    </div>
  );
}
