"use server";

import { requireStudent } from "@/lib/auth";
import { assignGrade, PER_GRADE } from "@/lib/diagnosis";
import { store } from "@/lib/store";

export type DiagAnswer = { grade: number; no: number; choice: number };
export type DiagResult = { scores: Record<string, number>; assigned: number };

/** 진단 30문항 채점 → 시작 학년 배정 (PRD 6.3) */
export async function submitDiagnosis(answers: DiagAnswer[]): Promise<DiagResult> {
  const me = await requireStudent();
  if (me.currentGrade && !me.rediagnosisAllowed) throw new Error("이미 실력 확인을 했어요.");
  if (!Array.isArray(answers) || answers.length !== PER_GRADE * 6) throw new Error("30문제를 모두 풀어 주세요.");

  const scores: Record<string, number> = {};
  for (let g = 1; g <= 6; g++) {
    const mine = answers.filter((a) => a.grade === g);
    const nos = new Set(mine.map((a) => a.no));
    if (mine.length !== PER_GRADE || nos.size !== PER_GRADE) throw new Error("문제 구성이 올바르지 않아요.");
    // choice 0 = "잘 모르겠어요"
    scores[g] = mine.filter((a) => Number.isInteger(a.no) && a.choice === a.no).length;
  }
  const assigned = assignGrade(scores);
  await store().updateStudent(me.id, {
    diagnosis: { scores, assigned, at: new Date().toISOString() },
    current_grade: assigned,
    rediagnosis_allowed: false,
  });
  return { scores, assigned };
}
