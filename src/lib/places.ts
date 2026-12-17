// 수사 장소: 단계마다 마을의 한 곳으로 가서 깡깡단을 만나요.
// 주마다 두 장소를 번갈아 가요 (홀수 주 / 짝수 주). 그림은 public/art/places/
// office·shop·tower·square 는 선생님 마을 그림을 크게 키워 잘라 낸 것,
// bridge·lake·bakery·forest 는 같은 화풍으로 새로 만든 것 (그림 목록.md 참고)

export type Place = {
  key: string;
  name: string;
  img: string;
  /** 도착해서 본 이상한 일 (해설, 가운데) */
  arrive: string;
};

const P = (key: string, name: string, arrive: string): Place => ({ key, name, img: `/art/places/${key}.webp`, arrive });

export const OFFICE = P("office", "탐정 사무소", "");

const BY_STAGE: Record<2 | 3 | 4 | 5, [Place, Place]> = {
  // 고냥이: 비슷한 말·반대말로 바꿔치기
  2: [
    P("bridge", "개울 다리", "개울 다리를 건너는데… 어? 표지판 글자가 슬쩍 바뀌어 있어요!"),
    P("lake", "호숫가", "호숫가 나무 팻말을 읽어 보니… 낱말이 뒤죽박죽 바뀌어 있어요!"),
  ],
  // 끼토: 문장 속 단어 숨기기 (빈칸)
  3: [
    P("shop", "마을 가게", "마을 가게 앞 쪽지에 글자가 군데군데 뻥 뚫려 있어요!"),
    P("bakery", "빵집", "고소한 빵집 앞 칠판 메뉴판… 글자가 뿅 사라졌어요!"),
  ],
  // 엉멍이: 엉터리 무전 (문장 고치기)
  4: [
    P("tower", "나무 위 망루", "나무 위 망루에서 치익- 이상한 무전 소리가 들려요!"),
    P("forest", "숲길", "숲길 등불 아래에서 치익- 엉터리 무전이 흘러나와요!"),
  ],
  // 번짹: 틀린 단어 물어 가기 (되찾기)
  5: [
    P("square", "광장 게시판", "광장 게시판에 붙여 둔 단어 쪽지가 몽땅 사라졌어요!"),
    P("office", "탐정 사무소 앞", "사무소 앞 칠판에 적어 둔 단어가 감쪽같이 없어졌어요!"),
  ],
};

/** 그 주·그 단계에 갈 장소 (1단계는 탐정 사무소) */
export function placeFor(stage: number, weekNo: number): Place {
  if (stage < 2 || stage > 5) return OFFICE;
  return BY_STAGE[stage as 2 | 3 | 4 | 5][weekNo % 2 === 1 ? 0 : 1];
}
