import Link from "next/link";
import { requireStudent } from "@/lib/auth";
import { store, storeReady } from "@/lib/store";
import SetupNotice from "@/components/SetupNotice";
import Notebook from "@/app/today/Notebook";
import { BEAR } from "@/lib/lines";
import { Bubble } from "@/app/today/parts";
import Fit from "@/components/Fit";
import Ico from "@/components/Ico";
import SoundToggle from "@/components/SoundToggle";

export const metadata = { title: "수사 수첩 · 똑똑아침말" };

// 수사 수첩: 지금까지 마친 주마다 되찾은 단어 8개 (지난주 기록도 넘겨 보기, PRD 6.10)
export default async function NotebookPage({ searchParams }: PageProps<"/notebook">) {
  if (!(await storeReady())) return <SetupNotice />;
  const me = await requireStudent();
  const st = store();
  const done = (await st.listAllWeeklySets(me.id)).filter((s) => s.next_stage >= 6);
  const sp = await searchParams;
  const i = Math.min(Math.max(0, Number(sp.p ?? done.length - 1) || 0), Math.max(0, done.length - 1));
  const set = done[i];

  let words: string[] = [];
  if (set) {
    const vocab = await st.listVocab(set.grade);
    words = set.word_nos.map((no) => vocab.find((v) => v.no === no)?.word ?? "");
  }

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 wide:py-4">
      <Fit>
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">📒 수사 수첩</h1>
        <span className="flex items-center gap-2">
          <SoundToggle />
          <Link href="/today" className="btn btn-soft min-h-0 px-4 py-2">
            <Ico i="🔎">오늘의 수사로</Ico>
          </Link>
        </span>
      </header>

      {!set ? (
        <Bubble img={BEAR.img} name={BEAR.name}>
          아직 수첩이 비어 있어. 한 주 수사(1~5단계)를 모두 마치면 되찾은 단어가 여기에 적혀!
        </Bubble>
      ) : (
        <>
          {/* 가로 화면: 넘기는 버튼까지 보이게 수첩 크기를 화면 높이에 맞춤 */}
          <div className="wide:mx-auto wide:w-[120vh] wide:max-w-full">
            <Notebook
              title={set.is_review_week ? `${set.grade}학년 복습 주간` : `${set.grade}학년 ${set.week_no}주차`}
              words={words}
            />
          </div>
          <nav className="mt-5 flex items-center justify-between" aria-label="수첩 넘기기">
            {i > 0 ? (
              <Link href={`/notebook?p=${i - 1}`} className="btn btn-soft">
                <Ico i="⬅️">지난 주</Ico>
              </Link>
            ) : (
              <span />
            )}
            <span className="text-ink-soft">
              {i + 1} / {done.length}
            </span>
            {i < done.length - 1 ? (
              <Link href={`/notebook?p=${i + 1}`} className="btn btn-soft">
                <Ico i="➡️" after>
                  다음 주
                </Ico>
              </Link>
            ) : (
              <span />
            )}
          </nav>
        </>
      )}
      </Fit>
    </main>
  );
}
