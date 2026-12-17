import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { buildDiagnosis } from "@/lib/diagnosis";
import { storeReady } from "@/lib/store";
import SetupNotice from "@/components/SetupNotice";
import CheckQuiz from "./CheckQuiz";

export const metadata = { title: "탐정 실력 확인 · 똑똑아침말" };

// 처음 한 번, 또는 선생님이 '다시 진단'을 허락했을 때만
export default async function CheckPage() {
  if (!(await storeReady())) return <SetupNotice />;
  const me = await requireStudent();
  if (!me.storySeen) redirect("/story");
  if (me.currentGrade && !me.rediagnosisAllowed) redirect("/today");
  return <CheckQuiz nickname={me.nickname} items={await buildDiagnosis()} />;
}
