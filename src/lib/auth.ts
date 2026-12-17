import "server-only";
import { redirect } from "next/navigation";
import { store } from "./store";
import { isTeacher, readStudentSession } from "./session";

export type CurrentStudent = {
  id: string;
  number: number;
  nickname: string;
  currentGrade: number | null;
  currentWeek: number;
  storySeen: boolean;
  rediagnosisAllowed: boolean;
  scenesSeen: Record<string, boolean>;
  graduated: boolean;
};

// 학생 화면에서 쓰는 "지금 로그인한 학생" (Data Access Layer)
// 쿠키의 session_version 이 저장소 값과 다르면(교사가 비번 초기화) 로그인 무효.
export async function getCurrentStudent(): Promise<CurrentStudent | null> {
  const s = await readStudentSession();
  if (!s) return null;
  const row = await store().getStudent(s.sid);
  if (!row || !row.pin_hash || row.session_version !== s.v) return null;
  return {
    id: row.id,
    number: row.number,
    nickname: row.nickname,
    currentGrade: row.current_grade,
    currentWeek: row.current_week,
    storySeen: row.story_seen,
    rediagnosisAllowed: row.rediagnosis_allowed,
    scenesSeen: row.scenes_seen ?? {},
    graduated: row.graduated,
  };
}

export async function requireStudent() {
  const student = await getCurrentStudent();
  if (!student) redirect("/login");
  return student;
}

export async function requireTeacher() {
  if (!(await isTeacher())) redirect("/teacher/login");
}
