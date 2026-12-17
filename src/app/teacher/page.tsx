import Link from "next/link";
import { requireTeacher } from "@/lib/auth";
import { store, storeReady } from "@/lib/store";
import SetupNotice from "@/components/SetupNotice";
import { todayKST } from "@/lib/learning";
import {
  asPeriod,
  daysBetween,
  kstMidnightISO,
  lastActiveDays,
  pct,
  periodStart,
  PERIODS,
  rate,
  topWrong,
} from "@/lib/stats";
import { logoutTeacher } from "@/app/actions/teacher";
import AddStudentForm from "./AddStudentForm";
import TeacherNav from "./TeacherNav";

export const metadata = { title: "교사 대시보드 · 똑똑아침말" };

// 교사 현황판 (PRD 6.9)
export default async function TeacherPage({ searchParams }: PageProps<"/teacher">) {
  if (!(await storeReady())) return <SetupNotice />;
  await requireTeacher();

  const period = asPeriod((await searchParams).period);
  const from = periodStart(period);
  const st = store();
  const today = todayKST();
  const [students, recs, comps, last] = await Promise.all([
    st.listStudents(),
    st.listRecords(from ? { since: kstMidnightISO(from) } : {}),
    st.listCompletions({ since: kstMidnightISO(today) }),
    lastActiveDays(),
  ]);

  const doneToday = new Set(comps.filter((c) => c.day === today).map((c) => c.student_id));
  const grades = students.map((s) => s.current_grade).filter((g): g is number => !!g);
  const avgGrade = grades.length ? (grades.reduce((a, b) => a + b, 0) / grades.length).toFixed(1) : "-";
  const wrong = await topWrong(recs, 5);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8 text-base">
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">교사 대시보드</h1>
        <form action={logoutTeacher}>
          <button className="btn btn-soft">나가기</button>
        </form>
      </header>
      <TeacherNav current="/teacher" />

      {st.kind === "local" && (
        <p className="mb-6 rounded-2xl border-2 border-bear bg-[#fff8e1] px-5 py-3">
          <b>개발용 임시 저장소</b>를 쓰는 중입니다 (이 PC의 <code>.local-data/db.json</code>). Supabase 키를
          넣으면 자동으로 Supabase 로 바뀝니다.
        </p>
      )}

      <section className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="오늘 마친 학생" value={`${doneToday.size} / ${students.length}명`} />
        <Stat label="반 평균 학년" value={avgGrade === "-" ? "-" : `${avgGrade}학년`} />
        <Stat label={`정답률 (${PERIODS[period]})`} value={pct(rate(recs))} />
      </section>

      <section className="mb-6 rounded-2xl bg-card p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">반 전체 많이 틀린 단어</h2>
          <nav className="flex gap-2" aria-label="기간">
            {(Object.keys(PERIODS) as (keyof typeof PERIODS)[]).map((p) => (
              <Link
                key={p}
                href={`/teacher?period=${p}`}
                className={`rounded-full px-4 py-1.5 ${p === period ? "bg-coat text-white" : "bg-paper"}`}
              >
                {PERIODS[p]}
              </Link>
            ))}
          </nav>
        </div>
        {wrong.length === 0 ? (
          <p className="text-ink-soft">이 기간에 틀린 단어 기록이 없습니다.</p>
        ) : (
          <ol className="flex flex-wrap gap-3">
            {wrong.map((w, i) => (
              <li key={`${w.grade}-${w.no}`} className="rounded-xl bg-paper px-4 py-2">
                {i + 1}. <b>{w.word}</b> <span className="text-sm text-ink-soft">({w.grade}학년 · {w.n}회)</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="mb-6 rounded-2xl bg-card p-6">
        <h2 className="mb-4 text-lg font-bold">우리 반 학생 ({students.length}명)</h2>
        {students.length === 0 ? (
          <p className="text-ink-soft">아직 등록한 학생이 없습니다. 아래에서 등록하세요.</p>
        ) : (
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b-2 border-line text-left">
                <th className="py-2">번호</th>
                <th>별명</th>
                <th>학년 · 주</th>
                <th>정답률 ({PERIODS[period]})</th>
                <th>오늘</th>
                <th>마지막 활동</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => {
                const mine = recs.filter((r) => r.student_id === s.id);
                const lastDay = last.get(s.id);
                const idle = lastDay ? daysBetween(lastDay, today) : null;
                const warn = idle === null ? !!s.current_grade : idle >= 3;
                return (
                  <tr key={s.id} className={`border-b border-line ${warn ? "bg-[#fdecec]" : ""}`}>
                    <td className="py-3">{s.number}</td>
                    <td>
                      <Link href={`/teacher/students/${s.id}`} className="font-bold text-coat underline-offset-4 hover:underline">
                        {s.nickname}
                      </Link>
                    </td>
                    <td>
                      {s.current_grade ? `${s.current_grade}학년 · ${s.current_week}/25주` : <span className="text-ink-soft">진단 전</span>}
                      {s.graduated && " 🎓"}
                    </td>
                    <td>{pct(rate(mine))}</td>
                    <td>{doneToday.has(s.id) ? "✅" : "—"}</td>
                    <td className={warn ? "font-bold text-danger" : ""}>
                      {lastDay ? (idle === 0 ? "오늘" : `${idle}일 전`) : "없음"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <p className="mt-3 text-sm text-ink-soft">빨간 줄: 3일 이상 활동이 없는 학생. 별명을 누르면 자세히 볼 수 있어요.</p>
      </section>

      <section className="rounded-2xl bg-card p-6">
        <h2 className="mb-4 text-lg font-bold">학생 등록</h2>
        <AddStudentForm />
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-card px-5 py-4">
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}
