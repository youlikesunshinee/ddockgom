import { requireTeacher } from "@/lib/auth";
import { storeReady } from "@/lib/store";
import SetupNotice from "@/components/SetupNotice";
import TeacherNav from "../TeacherNav";
import { ResetYearForm, UploadForm } from "./forms";

export const metadata = { title: "엑셀 · 새 학년도 · 똑똑아침말" };

export default async function ManagePage() {
  if (!(await storeReady())) return <SetupNotice />;
  await requireTeacher();
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8 text-base">
      <h1 className="mb-4 text-2xl font-bold">엑셀 · 새 학년도</h1>
      <TeacherNav current="/teacher/manage" />

      <section className="mb-6 rounded-2xl bg-card p-6">
        <h2 className="mb-2 text-lg font-bold">기록 내려받기</h2>
        <p className="mb-4 text-ink-soft">학생 현황 · 날짜별 활동 · 문제 기록 · 문장 기록 · 많이 틀린 단어를 시트별로 담은 엑셀입니다.</p>
        <a href="/teacher/export" className="btn" download>
          엑셀로 내려받기
        </a>
      </section>

      <section className="mb-6 rounded-2xl bg-card p-6">
        <h2 className="mb-2 text-lg font-bold">어휘 엑셀 올리기</h2>
        <p className="mb-4 text-ink-soft">
          처음 받은 어휘 엑셀과 같은 모양(시트 &lsquo;1학년&rsquo;~&lsquo;6학년&rsquo;, 칸: 번호·범주·어휘·품사·뜻·예문)이어야 합니다. 학년마다 200개,
          빈칸·겹치는 단어가 있으면 저장하지 않고 알려 줍니다. 바뀐 줄만 저장하고, 단어나 예문이 바뀐 줄은 3단계 빈칸 문제를 새로 만듭니다.
        </p>
        <UploadForm />
      </section>

      <section className="rounded-2xl border-2 border-danger bg-card p-6">
        <h2 className="mb-2 text-lg font-bold text-danger">새 학년도 시작</h2>
        <p className="mb-4 text-ink-soft">
          학생 명단과 모든 학습 기록(문제·문장·수사 수첩)을 지웁니다. 학습 내용(어휘·문제)과 금지어는 그대로 남습니다. 지우기 전에 위에서 기록을
          내려받아 두세요. <b>되돌릴 수 없습니다.</b>
        </p>
        <ResetYearForm />
      </section>
    </main>
  );
}
