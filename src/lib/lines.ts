// 요원 대사표 (PRD 7.6). AI 가 아니라 앱이 정해진 문구를 그대로 보여 줍니다.
// 그림은 public/art/ (선생님이 그린 그림을 영어 파일 이름으로 복사).

import { markNick } from "./nick";

export type Form = "robot" | "half" | "animal";
/** img: public/art 안 그림 경로. face: 그림을 못 불러올 때 대신 쓸 이모지 */
export type Speaker = { name: string; face: string; img: string };
export type StageLines = Speaker & { enter: string; correct: string; wrong: string };

// 말풍선에서는 둘이 따로 나와서: 머리 위 별햄이를 뺀 똑곰이, 아래까지 그린 별햄이 (그림 목록.md)
// 둘이 함께 있는 원래 그림 bear.png 는 수사 완료 축하 화면에서 씀
export const BEAR: Speaker = { name: "똑곰이", face: "🐻", img: "/art/bear-solo.png" };
export const HAM: Speaker = { name: "별햄이", face: "🐹", img: "/art/hamster-full.png" };

// 요원 그림 파일 이름 앞부분 (예: cat-robot.png, cat-half.png, cat-animal.png)
const ART: Record<2 | 3 | 4 | 5, string> = { 2: "cat", 3: "rabbit", 4: "dog", 5: "sparrow" };
export const agentImg = (stage: 2 | 3 | 4 | 5, form: Form) => `/art/${ART[stage]}-${form}.png`;

/** 7.4 변신 진행: 1~12주 로봇, 13주부터·복습 주간은 반만 로봇, 6학년까지 마치면 동물 */
export function formFor(weekNo: number, isReviewWeek: boolean, graduated = false): Form {
  if (graduated) return "animal";
  return weekNo >= 13 || isReviewWeek ? "half" : "robot";
}

const TABLE: Record<2 | 3 | 4 | 5, Omit<Speaker, "img"> & Record<Form, { enter: string; correct: string; wrong: string }>> = {
  2: {
    name: "고냥이",
    face: "🐱",
    robot: { enter: "단어를 슬쩍 바꿔 놨다냥. 찾아보시지!", correct: "칫, 들켰다냥!", wrong: "속았구냥~" },
    half: { enter: "고글이 자꾸 흘러내린다냥…", correct: "어? 몸이 가벼워졌다냥…", wrong: "헤헤, 아직은 내가 이긴다냥!" },
    animal: { enter: "비슷한 말 찾기, 나도 같이 할래냥!", correct: "역시 똑똑하다냥!", wrong: "힌트 보면 금방 찾을 거다냥!" },
  },
  3: {
    name: "끼토",
    face: "🐰",
    robot: { enter: "후후~ 문장 속 단어를 뿅! 숨겼지.", correct: "후후… 어떻게 찾았지?", wrong: "후후~ 못 찾았지?" },
    half: { enter: "후후… 귀가 다시 말랑해졌어.", correct: "외눈안경이 툭 떨어졌잖아!", wrong: "후후, 다음 칸도 숨겨 놨어!" },
    animal: { enter: "숨은 단어, 같이 찾아보자!", correct: "와, 단서를 딱 찾았네!", wrong: "앞뒤 문장을 다시 보자!" },
  },
  // 4단계: correct = 다시 쓰기 없이 통과, wrong = 다시 쓰기로 넘어갈 때
  4: {
    name: "엉멍이",
    face: "🐶",
    robot: {
      enter: "치익- 엉터리 무전 발사! 고쳐 볼 테면 고쳐 봐라 멍!",
      correct: "치익… 신호가 잡혔다고? 멍!",
      wrong: "치익- 헷갈렸지 멍?",
    },
    half: {
      enter: "치익… 오늘 무전은 좀 덜 엉망이다 멍.",
      correct: "어? 꼬리가 다시 움직인다 멍!",
      wrong: "아직은 내 무전이 더 세다 멍!",
    },
    animal: { enter: "같이 문장 고쳐 보자 멍!", correct: "멋진 문장이다 멍!", wrong: "괜찮아, 다시 써 보자 멍!" },
  },
  5: {
    name: "번짹",
    face: "🐦",
    robot: { enter: "틀린 단어, 내가 물어 간다 짹!", correct: "앗, 뺏겼다 짹!", wrong: "번개처럼 슝~ 짹!" },
    half: { enter: "날개가… 깃털이 돋는다 짹?", correct: "깃털이 또 생겼다 짹!", wrong: "아직 내가 더 빠르다 짹!" },
    animal: { enter: "되찾은 단어, 수첩에 적자 짹!", correct: "다 찾았다 짹짹!", wrong: "한 번 더 보면 된다 짹!" },
  },
};

export function stageLines(stage: 2 | 3 | 4 | 5, form: Form): StageLines {
  const t = TABLE[stage];
  return { name: t.name, face: t.face, img: agentImg(stage, form), ...t[form] };
}

/** 1단계(월) 똑곰이 수사 파일 */
export const STAGE1_LINES = {
  enter: (nick: string) => `${markNick(nick)} 탐정, 이번 주 수사 파일이야. 단어 단서 8개를 하나씩 살펴보자!`,
  review: (nick: string) =>
    `${markNick(nick)} 탐정, 이번 주는 복습 주간이야! 많이 헷갈렸던 단어 8개를 다시 수사하자. 이번엔 꼭 잡을 수 있어!`,
  last: "마지막 단서야. 다 읽었으면 수사 파일을 덮자!",
};

/** 특별 장면 (PRD 7.4) */
export const SCENES = {
  half: {
    img: "/art/scene-half.png",
    title: "어? 몸이… 이상하다?",
    lines: [
      { who: "깡깡단", text: "어? 몸이… 이상하다?" },
      { who: "별햄이", text: "탐정이 익힌 단어 덕분이야!" },
    ],
    button: "계속 수사하기",
  },
  thanks: {
    img: "/art/scene-thanks.png",
    title: "다시 친구 하자!",
    lines: [{ who: "깡깡단", text: "똑곰아, 그리고 {nick} 탐정! 고마워. 다시 친구 하자!" }],
    button: "좋아, 친구야!",
  },
  again: {
    img: "/art/scene-robot-again.png",
    title: "철컹!",
    lines: [
      { who: "깡깡단", text: "더 어려운 단어로는 이길 수 있을 줄 알았는데…" },
      { text: "그 순간, 철컹! 친구들이 다시 로봇이 되어 버렸어요." },
      { who: "똑곰이", text: "{nick} 탐정, 새 학년 단어로 다시 친구들을 되찾자!" },
    ],
    button: "새 수사 시작!",
  },
} as const;

export const STAGE_NAMES: Record<number, string> = {
  1: "수사 파일 (단어 익히기)",
  2: "바꿔치기 찾기 (비슷한 말·반대말)",
  3: "숨은 단어 찾기 (빈칸)",
  4: "엉터리 무전 고치기 (문장 만들기)",
  5: "단어 되찾기 (복습)",
};

/** 마무리 격려 (6.10) */
export function cheer(correct: number | null, total: number | null) {
  if (correct == null || !total) return "오늘 단서를 모두 챙겼어요. 내일 또 만나요!";
  const r = correct / total;
  if (r === 1) return "한 번에 다 맞혔어요! 깡깡단이 깜짝 놀랐을 거예요.";
  if (r >= 0.75) return "아주 잘했어요! 헷갈린 단어는 5단계에서 다시 만나요.";
  if (r >= 0.5) return "끝까지 해낸 게 멋져요. 힌트로 찾은 단어도 다 단서가 돼요.";
  return "어려운 단어가 많았죠? 끝까지 푼 것만으로도 탐정 실력이 늘었어요!";
}
