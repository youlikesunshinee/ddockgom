import Link from "next/link";
import { requireTeacher } from "@/lib/auth";
import { store, storeReady } from "@/lib/store";
import SetupNotice from "@/components/SetupNotice";
import { markReviewed } from "@/app/actions/content";
import TeacherNav from "../TeacherNav";
import { Stage2Form, Stage3Form, VocabForm } from "./forms";

export const metadata = { title: "학습 내용 고치기 · 똑똑아침말" };

// 어휘 뜻·예문, 2단계 문제, 3단계 빈칸 고치기 + 3단계 검토 표시 (PRD 6.9)
export default async function ContentPage({ searchParams }: PageProps<"/teacher/content">) {
  if (!(await storeReady())) return <SetupNotice />;
  await requireTeacher();
  const sp = await searchParams;
  const grade = Math.min(6, Math.max(1, Number(sp.grade) || 1));
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const todo = sp.todo === "1";
  const sel = Number(sp.no) || null;

  const st = store();
  const [vocab, s2, s3] = await Promise.all([st.listVocab(grade), st.listStage2(grade), st.listStage3(grade)]);
  const s3map = new Map(s3.map((x) => [x.no, x]));
  const list = vocab.filter((v) => (!q || v.word.includes(q)) && (!todo || !s3map.get(v.no)?.reviewed));
  const reviewed = s3.filter((x) => x.reviewed).length;
  const href = (p: Record<string, string | number | null>) => {
    const u = new URLSearchParams();
    const all = { grade, q: q || null, todo: todo ? 1 : null, no: sel, ...p };
    for (const [k, v] of Object.entries(all)) if (v !== null && v !== "") u.set(k, String(v));
    return `/teacher/content?${u}`;
  };

  const v = sel ? vocab.find((x) => x.no === sel) : null;
  const q2 = v ? s2.find((x) => x.no === v.no) : null;
  const q3 = v ? s3map.get(v.no) : null;

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8 text-base">
      <h1 className="mb-4 text-2xl font-bold">학습 내용 고치기</h1>
      <TeacherNav current="/teacher/content" />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {[1, 2, 3, 4, 5, 6].map((g) => (
          <Link key={g} href={href({ grade: g, no: null })} className={`btn min-h-0 px-4 py-2 ${g === grade ? "" : "btn-soft"}`}>
            {g}학년
          </Link>
        ))}
        <form className="ml-auto flex gap-2" action="/teacher/content">
          <input type="hidden" name="grade" value={grade} />
          {todo && <input type="hidden" name="todo" value="1" />}
          <input name="q" defaultValue={q} placeholder="단어 찾기" className="field max-w-40" aria-label="단어 찾기" />
          <button className="btn btn-soft min-h-0 px-4 py-2">찾기</button>
        </form>
      </div>
      <p className="mb-4 text-ink-soft">
        3단계 검토 완료 {reviewed} / {s3.length} ·{" "}
        <Link href={href({ todo: todo ? null : 1, no: null })} className="text-coat underline">
          {todo ? "모두 보기" : "검토 안 한 것만 보기"}
        </Link>
      </p>

      <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
        <ol className="flex max-h-[75vh] flex-col overflow-y-auto rounded-2xl bg-card p-2">
          {list.map((x) => {
            const r = s3map.get(x.no)?.reviewed;
            return (
              <li key={x.no} className={`flex items-center justify-between rounded-xl px-3 py-2 ${x.no === sel ? "bg-paper" : ""}`}>
                <Link href={href({ no: x.no })} className="flex-1">
                  <span className="text-sm text-ink-soft">{x.no}.</span> {x.word}
                </Link>
                <form action={markReviewed}>
                  <input type="hidden" name="grade" value={grade} />
                  <input type="hidden" name="no" value={x.no} />
                  <input type="hidden" name="reviewed" value={r ? "0" : "1"} />
                  <button title={r ? "검토 완료 (누르면 취소)" : "3단계 검토 완료로 표시"} className={r ? "text-coat" : "text-line"}>
                    ✔
                  </button>
                </form>
              </li>
            );
          })}
          {list.length === 0 && <li className="px-3 py-2 text-ink-soft">없습니다.</li>}
        </ol>

        {v ? (
          <div className="flex flex-col gap-6" key={`${grade}-${v.no}`}>
            <section className="rounded-2xl bg-card p-6">
              <h2 className="mb-3 text-lg font-bold">
                {v.no}. {v.word} <span className="text-sm font-normal text-ink-soft">{v.pos} · {v.category}</span>
              </h2>
              <VocabForm v={v} />
            </section>
            {q2 && (
              <section className="rounded-2xl bg-card p-6">
                <h2 className="mb-3 text-lg font-bold">2단계 · {q2.qtype}</h2>
                <Stage2Form q={q2} />
              </section>
            )}
            {q3 && (
              <section className="rounded-2xl bg-card p-6">
                <h2 className="mb-3 text-lg font-bold">
                  3단계 빈칸 <span className="text-sm font-normal text-ink-soft">· {q3.method}</span>
                </h2>
                <Stage3Form q={q3} />
              </section>
            )}
          </div>
        ) : (
          <p className="rounded-2xl bg-card p-6 text-ink-soft">왼쪽에서 단어를 고르세요. ✔ 를 누르면 3단계 빈칸을 &ldquo;검토 완료&rdquo;로 표시합니다.</p>
        )}
      </div>
    </main>
  );
}
