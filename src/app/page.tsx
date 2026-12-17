import { redirect } from "next/navigation";
import { storeReady } from "@/lib/store";
import { getCurrentStudent } from "@/lib/auth";
import SetupNotice from "@/components/SetupNotice";

// 홈 화면 바로가기가 여는 첫 주소.
// 로그인되어 있으면 바로 오늘 활동으로, 아니면 로그인으로 보냅니다 (PRD 6.2).
export default async function Home() {
  if (!(await storeReady())) return <SetupNotice />;
  const student = await getCurrentStudent();
  redirect(student ? "/today" : "/login");
}
