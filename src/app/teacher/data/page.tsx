import Link from "next/link";
import { requireTeacher } from "@/lib/auth";
import { store, storeReady } from "@/lib/store";
import SetupNotice from "@/components/SetupNotice";
import TeacherNav from "../TeacherNav";

export const metadata = { title: "학습 데이터 · 똑똑아침말" };

const BLANK = "{{빈칸}}";

// 학년별 어휘 + 2단계 + 3단계 미리보기 (검토용). 수정 기능은 대시보드 단계에서 붙입니다.
export default async function DataPage({ searchParams }: PageProps<"/teacher/data">) {
  if (!(await storeReady())) return <SetupNotice />;
  await requireTeacher();

  const sp = await searchParams;
  const grade = Math.min(6, Math.max(1, Number(sp.grade) || 1));
  const st = store();
  const [vocab, s2, s3] = await Promise.all([st.listVocab(grade), st.listStage2(grade), st.listStage3(grade)]);
  const s2map = new Map(s2.map((q) => [q.no, q]));
  const s3map = new Map(s3.map((q) => [q.no, q]));

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8 text-base">
      <h1 className="mb-4 text-2xl font-bold">학년별 미리보기</h1>
      <TeacherNav current="/teacher/data" />

      <nav className="mb-6 flex flex-wrap gap-2" aria-label="학년">
        {[1, 2, 3, 4, 5, 6].map((g) => (
          <Link
            key={g}
            href={`/teacher/data?grade=${g}`}
            className={`btn min-h-0 px-4 py-2 ${g === grade ? "" : "btn-soft"}`}
            aria-current={g === grade ? "page" : undefined}
          >
            {g}학년
          </Link>
        ))}
      </nav>

      {vocab.length === 0 ? (
        <p className="rounded-2xl bg-card p-6">
          데이터가 없습니다. 프로젝트 폴더에서 <code>npm run seed:build</code> 를 실행해 주세요.
        </p>
      ) : (
        <ol className="flex flex-col gap-3">
          {vocab.map((v) => {
            const q2 = s2map.get(v.no);
            const q3 = s3map.get(v.no);
            return (
              <li key={v.no} className="grid gap-3 rounded-2xl bg-card p-4 md:grid-cols-3">
                <div>
                  <p className="text-sm text-ink-soft">
                    {v.no}번 · {v.category}
                  </p>
                  <p className="text-lg font-bold">
                    {v.word} <span className="text-sm font-normal text-ink-soft">{v.pos}</span>
                  </p>
                  <p className="text-sm">{v.meaning}</p>
                  <p className="mt-1 text-sm text-ink-soft">예) {v.example}</p>
                </div>
                <div className="text-sm">
                  <p className="mb-1 font-bold text-coat">2단계 · {q2?.qtype ?? "없음"}</p>
                  {q2 && (
                    <>
                      <p>{q2.question}</p>
                      <Options options={q2.options} answer={q2.answer_index} />
                    </>
                  )}
                </div>
                <div className="text-sm">
                  <p className="mb-1 font-bold text-coat">
                    3단계 <span className="font-normal text-ink-soft">· {q3?.method ?? "없음"}</span>
                  </p>
                  {q3 && (
                    <>
                      <p>
                        {q3.blanked.split(BLANK).map((part, i) => (
                          <span key={i}>
                            {i > 0 && <span className="mx-1 inline-block min-w-12 border-b-2 border-ink" />}
                            {part}
                          </span>
                        ))}
                      </p>
                      <Options options={q3.options} answer={q3.answer_index} />
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </main>
  );
}

function Options({ options, answer }: { options: string[]; answer: number }) {
  return (
    <ol className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
      {options.map((o, i) => (
        <li key={i} className={i + 1 === answer ? "font-bold text-coat" : "text-ink-soft"}>
          {"①②③④"[i]} {o}
        </li>
      ))}
    </ol>
  );
}
