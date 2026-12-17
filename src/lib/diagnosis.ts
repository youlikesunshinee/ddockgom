import "server-only";
import { store, type VocabRow } from "./store";

// 탐정 실력 확인 (PRD 6.3): 학년별 5문항 × 6 = 30문항, 뜻 고르기 4지선다
export const PER_GRADE = 5;
export const PASS = 4; // 5문항 중 4개 이상이면 그 학년 통과

export type DiagItem = {
  grade: number;
  no: number;
  word: string;
  /** 보기 4개. no 가 문제의 no 와 같으면 정답 */
  options: { no: number; meaning: string }[];
};

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function itemsFor(vocab: VocabRow[]): DiagItem[] {
  return shuffle(vocab)
    .slice(0, PER_GRADE)
    .map((v) => {
      // 오답 뜻은 되도록 다른 범주에서 (비슷한 뜻이 섞여 헷갈리지 않게)
      const others = shuffle(vocab.filter((o) => o.no !== v.no && o.meaning !== v.meaning));
      const far = others.filter((o) => o.category !== v.category);
      const wrong = [...far, ...others.filter((o) => o.category === v.category)].slice(0, 3);
      return {
        grade: v.grade,
        no: v.no,
        word: v.word,
        options: shuffle([v, ...wrong]).map((o) => ({ no: o.no, meaning: o.meaning })),
      };
    });
}

export async function buildDiagnosis(): Promise<DiagItem[]> {
  const st = store();
  const all = await Promise.all([1, 2, 3, 4, 5, 6].map((g) => st.listVocab(g)));
  return all.flatMap(itemsFor);
}

/** 1학년부터 보며 4개 미만을 맞힌 첫 학년. 모두 4개 이상이면 6학년 */
export function assignGrade(scores: Record<string, number>) {
  for (let g = 1; g <= 6; g++) if ((scores[g] ?? 0) < PASS) return g;
  return 6;
}
