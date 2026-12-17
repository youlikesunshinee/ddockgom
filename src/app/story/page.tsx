import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { storeReady } from "@/lib/store";
import SetupNotice from "@/components/SetupNotice";
import StoryPages from "./StoryPages";

export const metadata = { title: "시작 이야기 · 똑똑아침말" };

// 시작 이야기 6장 (PRD 7.7). 처음 한 번만 보여 줍니다.
export default async function StoryPage() {
  if (!(await storeReady())) return <SetupNotice />;
  const me = await requireStudent();
  if (me.storySeen) redirect("/today");
  return <StoryPages nickname={me.nickname} />;
}
