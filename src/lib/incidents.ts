// 우당탕 사건: 매일 수사를 시작하기 전, 마을에서 벌어지는 짧은 소동 (요원마다 다른 장난)
// 사건 → (2~5단계는 장소 도착) → 문제. 깡깡단이 동물로 돌아온 뒤에는 같이 해결하러 가는 소동으로.

/** 사건이 벌어지는 마을 한가운데 (선생님이 만들어 온 마을 길 그림, 캐릭터 없음) */
export const VILLAGE_STREET = "/art/village-street.webp";

export type Incident = {
  /** 화면 가운데 크게 튀어나오는 소리 글자 */
  boom: string;
  /** 무슨 일이 벌어졌는지 (해설) */
  text: string;
  /** 사건 화면 아래 버튼 */
  button: string;
  /** 화면을 휙 가로지르며 날아가는 것 (요원 그림이 없을 때) */
  flyer?: string;
  /** 흩날리는 글자 조각 */
  bits: string[];
};

type Form = "robot" | "half" | "animal";

const T: Record<1 | 2 | 3 | 4 | 5, { boom: string; text: string; animal?: string; button: string; flyer?: string; bits: string[] }> = {
  1: {
    boom: "쾅! 쾅!",
    text: "탐정 사무소 문이 쾅 열리고 쪽지 한 장이 휙 날아들었어요! ‘이번 주 단어 8개, 우리가 몽땅 가져간다! - 깡깡단’",
    animal: "탐정 사무소 문이 쾅 열리고 쪽지 한 장이 휙! ‘이번 주에도 같이 단어 탐정 하자! - 깡깡단 친구들’",
    button: "수사 파일 펼치기!",
    flyer: "📜",
    bits: ["📄", "✉️", "?", "!", "📄"],
  },
  2: {
    boom: "우당탕!",
    text: "마을 길에서 우당탕 소리! 고냥이가 표지판을 한 아름 안고 지붕 위로 휙 달아났어요!",
    animal: "마을 길에서 우당탕 소리! 바람에 표지판 글자가 뒤죽박죽 섞였대요. 고냥이가 같이 고치자며 달려와요!",
    button: "무슨 일이지? 가 보자!",
    bits: ["가", "냥", "글", "말", "?"],
  },
  3: {
    boom: "펑!",
    text: "펑! 하얀 연기가 피어오르더니… 끼토가 글자를 주머니에 쏙쏙 넣고 사라졌어요!",
    animal: "펑! 하얀 연기 속에서 글자가 뿅뿅 숨어 버렸어요. 끼토가 같이 찾자며 깡충 뛰어와요!",
    button: "어디로 갔지? 쫓아가자!",
    bits: ["ㄱ", "ㄴ", "ㅁ", "?", "뿅"],
  },
  4: {
    boom: "치익- 지지직!",
    text: "마을 확성기에서 지지직! 엉터리 무전이 마구 쏟아져요! 엉멍이의 장난이에요!",
    animal: "마을 확성기에서 지지직! 무전이 엉망으로 꼬였대요. 엉멍이가 같이 고치자며 꼬리를 흔들어요!",
    button: "무전 소리를 따라가자!",
    bits: ["치익", "멍!", "~", "?", "!"],
  },
  5: {
    boom: "푸드덕!",
    text: "푸드덕! 번짹이 이번 주 단어 쪽지를 물고 번개처럼 날아갔어요!",
    animal: "푸드덕! 단어 쪽지가 바람에 날아갔어요. 번짹이 같이 되찾자며 날아와요!",
    button: "되찾으러 가자!",
    bits: ["📄", "짹", "⚡", "📄", "!"],
  },
};

export function incidentFor(stage: number, form: Form = "robot"): Incident {
  const s = T[(stage >= 1 && stage <= 5 ? stage : 1) as 1 | 2 | 3 | 4 | 5];
  return {
    boom: s.boom,
    text: form === "animal" && s.animal ? s.animal : s.text,
    button: s.button,
    flyer: s.flyer,
    bits: s.bits,
  };
}
