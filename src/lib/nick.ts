// 학생 별명 표시: 대사 글 속 별명 앞뒤에 보이지 않는 표시를 붙여 두면
// components/Phrases.tsx 가 그 부분만 다른 글꼴·색(.nick)으로 보여 줍니다.
export const NICK_MARK = "⁣";
export const markNick = (nick: string) => `${NICK_MARK}${nick}${NICK_MARK}`;
