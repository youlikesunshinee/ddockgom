"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { sentenceDone } from "@/lib/feedback";
import { judgeAfterWeek, pickWeekWords, reviewNos, todayKST } from "@/lib/learning";
import { store } from "@/lib/store";

/** 지금 로그인한 학생의 "오늘 할 수 있는" 묶음인지 확인 */
async function ownSet(setId: string, stage: number) {
  const me = await requireStudent();
  const set = await store().latestWeeklySet(me.id);
  if (!set || set.id !== setId || set.grade !== me.currentGrade) throw new Error("지금 하는 묶음이 아니에요.");
  if (set.next_stage !== stage) throw new Error("이미 끝낸 단계예요.");
  if (set.last_done_date === todayKST()) throw new Error("오늘 활동은 이미 끝났어요.");
  return { me, set };
}

/**
 * 2·3·5단계 문제 하나가 끝날 때 (맞혔거나 정답을 봤을 때) 기록.
 * 같은 문제는 첫 기록만 남습니다 (PRD 6.5: 힌트 없이 첫 시도에 맞힌 것만 정답).
 */
export async function recordAnswer(setId: string, stage: 2 | 3 | 5, no: number, firstTryCorrect: boolean) {
  if (stage !== 2 && stage !== 3 && stage !== 5) throw new Error("잘못된 단계");
  const { me, set } = await ownSet(setId, stage);
  const allowed = stage === 5 ? await reviewNos(set) : set.word_nos;
  if (!allowed.includes(no)) throw new Error("이번 문제 단어가 아니에요.");
  await store().addLearningRecord({
    student_id: me.id,
    weekly_set_id: set.id,
    grade: set.grade,
    no,
    stage,
    first_try_correct: firstTryCorrect,
    used_hint: !firstTryCorrect,
  });
}

/** 오늘 단계 마치기 → 다음 단계로, 완료 기록 저장. 5단계 뒤에는 승급 판정 */
export async function completeStage(setId: string, stage: number) {
  const { me, set } = await ownSet(setId, stage);
  const st = store();
  let correct: number | null = null;
  let total: number | null = null;
  if (stage === 2 || stage === 3 || stage === 5) {
    const need = stage === 5 ? await reviewNos(set) : set.word_nos;
    const recs = (await st.listLearningRecords(set.id, stage)).filter((r) => need.includes(r.no));
    if (recs.length < need.length) throw new Error("아직 안 푼 문제가 있어요.");
    correct = recs.filter((r) => r.first_try_correct).length;
    total = need.length;
  }
  if (stage === 4) {
    const rec = await st.getSentenceRecord(set.id);
    if (!rec || !sentenceDone(rec.attempts)) throw new Error("문장을 끝까지 써 주세요.");
    correct = rec.attempts.some((a) => a.passed) ? 1 : 0;
    total = 1;
  }
  const day = todayKST();
  if (await st.advanceWeeklySet(set.id, stage, day)) {
    await st.addDailyCompletion({ student_id: me.id, day, stage, correct, total });
    if (stage === 5) await judgeAfterWeek(me, set);
  }
  revalidatePath("/today");
  redirect("/today");
}

/** 특별 장면을 봤음 (13주 변신 / 승급 감사 / 다시 로봇) */
export async function markScene(key: string) {
  if (!/^(half|thanks|again)_g[1-6]$/.test(key)) throw new Error("잘못된 장면");
  const me = await requireStudent();
  await store().updateStudent(me.id, { scenes_seen: { ...me.scenesSeen, [key]: true } });
  revalidatePath("/today");
  redirect("/today");
}

/** 오늘 단계를 마친 뒤 바로 다음 단계(또는 다음 주 수사)를 이어서 하기 */
export async function continueNext() {
  const me = await requireStudent();
  const set = await store().latestWeeklySet(me.id);
  if (set && set.last_done_date === todayKST()) await store().setWeeklySetDay(set.id, null);
  revalidatePath("/today");
  redirect("/today");
}

// ── 개발용 (배포에서는 막힘) ──
function devOnly() {
  if (process.env.NODE_ENV === "production") throw new Error("개발 중에만 쓸 수 있어요.");
}

/** 하루 한 단계 제한을 풀어 바로 다음 단계를 해 볼 수 있게 */
export async function devNextDay() {
  devOnly();
  const me = await requireStudent();
  const set = await store().latestWeeklySet(me.id);
  if (set) await store().setWeeklySetDay(set.id, null);
  revalidatePath("/today");
  redirect("/today");
}

/**
 * 시험용: 지금 학년을 target 주 직전까지 다 배운 것처럼 채움 (모두 첫 시도 정답으로 기록).
 * 13 → 다음 주가 13주(반만 로봇 장면), 25 → 다음 주가 마지막 주(승급 판정)
 */
export async function devJump(target: 13 | 25) {
  devOnly();
  const me = await requireStudent();
  const st = store();
  const grade = me.currentGrade;
  if (!grade) return;
  const vocab = await st.listVocab(grade);
  for (;;) {
    const sets = await st.listWeeklySets(me.id, grade);
    const regular = sets.filter((s) => !s.is_review_week);
    const latest = sets.at(-1);
    if (latest && latest.next_stage < 6) {
      // 하던 묶음은 끝난 것으로
      for (let s = latest.next_stage; s <= 5; s++) await st.advanceWeeklySet(latest.id, s, "2000-01-01");
    }
    if (regular.length >= target - 1) break;
    const learned = new Set(regular.flatMap((s) => s.word_nos));
    const words = pickWeekWords(vocab, learned);
    if (!words) break;
    const set = await st.createWeeklySet({
      student_id: me.id,
      grade,
      week_no: regular.length + 1,
      word_nos: words,
      is_review_week: false,
    });
    for (const no of words)
      for (const stage of [2, 3] as const)
        await st.addLearningRecord({
          student_id: me.id,
          weekly_set_id: set.id,
          grade,
          no,
          stage,
          first_try_correct: true,
          used_hint: false,
        });
    for (let s = 1; s <= 5; s++) await st.advanceWeeklySet(set.id, s, "2000-01-01");
  }
  revalidatePath("/today");
  redirect("/today");
}
