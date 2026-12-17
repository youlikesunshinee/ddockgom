import { redirect } from "next/navigation";
import { isTeacher } from "@/lib/session";
import TeacherLoginForm from "./TeacherLoginForm";

export const metadata = { title: "교사 로그인 · 똑똑아침말" };

export default async function TeacherLoginPage() {
  if (await isTeacher()) redirect("/teacher");
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-10">
      <h1 className="mb-6 text-center text-2xl font-bold">교사 대시보드</h1>
      <TeacherLoginForm />
    </main>
  );
}
