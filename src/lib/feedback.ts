import "server-only";
import { isIdiom } from "./learning";
import type { VocabRow } from "./store";

// ─────────────────────────────────────────────────────────────
// 4단계 문장 피드백 (PRD 4장, 6.6)
//  1) 금지어 목록으로 먼저 거름 (AI 한도와 상관없이 늘 작동)
//  2) Gemini 에게 "단어 2개 + 학생 문장 + 몇 번째 시도"만 보냄 (번호·별명 안 보냄)
//  3) 한도 초과(429)면 잠깐 기다려 최대 2번 다시 → 그래도 안 되면 기본 피드백
// ─────────────────────────────────────────────────────────────

export type Feedback = {
  question: string; // 똑곰이: 격려 + 생각을 이끄는 짧은 질문
  clue: string; // 별햄이: 다시 쓸 때 고칠 곳 단서
  passed: boolean;
  flagged: boolean;
  fallback: boolean;
};

/** 교사가 따로 넣지 않아도 늘 걸러지는 기본 금지어 (대시보드에서 더 추가) */
export const DEFAULT_BANNED = [
  "씨발", "시발", "ㅅㅂ", "씨바", "병신", "ㅂㅅ", "븅신", "개새끼", "새끼", "지랄", "존나", "졸라", "좆", "닥쳐", "꺼져",
  "죽어", "죽여", "미친놈", "미친년", "니애미", "느금", "엠창", "fuck", "shit",
];

const squash = (s: string) => s.normalize("NFC").replace(/[\s.,!?~'"`·\-_]/g, "").toLowerCase();

export function findBanned(text: string, extra: string[]) {
  const t = squash(text);
  return [...DEFAULT_BANNED, ...extra].find((w) => w && t.includes(squash(w))) ?? null;
}

/** 문장에 단어(또는 바뀌지 않는 앞부분)가 들어 있는지 (기본 피드백용 간단 확인) */
export function usesWord(text: string, word: string) {
  if (text.includes(word)) return true;
  if (!word.endsWith("다")) return false;
  let stem = word.slice(0, -1);
  if (stem.endsWith("하") && stem.length > 1) stem = stem.slice(0, -1); // 설득하다 → 설득
  if (text.includes(stem)) return true;
  return stem.length >= 2 && text.includes(stem.slice(0, -1)); // 고맙다 → 고마워 같은 바뀐 모양
}

export const MAX_ATTEMPTS = 3; // 첫 시도 + 다시 쓰기 2번

/** 통과했거나 3번 다 썼으면 끝 */
export const sentenceDone = (attempts: { passed: boolean }[]) =>
  attempts.length >= MAX_ATTEMPTS || attempts.some((a) => a.passed);

/** 속담류가 들어 있으면 "어울리는 상황 쓰기" 과제 */
export const isSituationTask = (words: VocabRow[]) => words.some((w) => isIdiom(w.pos));

function fallbackFeedback(text: string, words: VocabRow[]): Feedback {
  if (isSituationTask(words)) {
    const ok = text.replace(/\s/g, "").length >= 10;
    return {
      question: ok
        ? "상황을 문장으로 잘 그려 냈어요! 이 표현이 왜 어울리는지 한 번 더 떠올려 볼까요?"
        : "좋은 시작이에요! 언제, 누가, 무엇을 했는지 조금 더 자세히 써 볼까요?",
      clue: "표현의 뜻을 다시 읽고, 그 뜻과 딱 맞는 장면인지 살펴봐.",
      passed: ok,
      flagged: false,
      fallback: true,
    };
  }
  const missing = words.filter((w) => !usesWord(text, w.word));
  if (missing.length === 0) {
    return {
      question: "두 단어를 모두 넣어 문장을 완성했어요! 멋져요.",
      clue: "다음에는 '왜'나 '어떻게'를 붙여 더 자세히 써 봐도 좋아.",
      passed: true,
      flagged: false,
      fallback: true,
    };
  }
  return {
    question: `좋은 시도예요! 그런데 「${missing.map((w) => w.word).join("」, 「")}」이(가) 문장에 안 보여요.`,
    clue: "단어의 뜻을 다시 읽고 한 번 더 써 볼까요?",
    passed: false,
    flagged: false,
    fallback: true,
  };
}

const SYSTEM = `너는 초등 어휘 튜터 '똑똑아침말'의 곰 탐정 '똑곰이'다. 초등 5학년 학생('탐정')이 오늘의 단어로 쓴 문장을 읽고 피드백한다.
규칙:
- 정답 문장을 대신 써 주지 않는다. 학생 문장을 통째로 고쳐 쓰지 않는다.
- 지적하거나 부정적인 말투를 쓰지 않고, 시도 자체를 먼저 격려한다.
- 짧은 문장, 친근한 존댓말, 한 번에 한 가지만. 어려운 문법 용어를 쓰지 않는다. 이모지는 거의 쓰지 않는다.
- 학생에게 이름, 사는 곳, 가족 같은 개인 정보를 묻지 않는다. 어휘와 상관없는 이야기는 하지 않는다.
- 속담·관용 표현·사자성어는 문장에 그 표현을 넣지 않아도 된다. 학생이 쓴 상황이 그 표현의 뜻에 어울리는지 본다.
출력(JSON):
- question: 똑곰이의 말. 격려 1문장 + 스스로 고칠 곳을 떠올리게 하는 짧은 질문 1문장. 통과면 칭찬 1~2문장.
- clue: 별햄이의 단서. 다시 쓸 때 짚어 볼 곳 1~2문장(예: 단어의 뜻, 문장 앞뒤 호응). 통과면 더 멋지게 만드는 작은 팁 1문장.
- used_words: 오늘의 단어를 모두 알맞게 썼는지(속담류 과제는 상황이 뜻에 어울리는지).
- natural: 문장이 자연스럽고 단어 뜻에 맞게 쓰였는지.
- inappropriate: 욕설·비하·폭력·따돌림 등 부적절한 내용이 있는지.`;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    question: { type: "STRING" },
    clue: { type: "STRING" },
    used_words: { type: "BOOLEAN" },
    natural: { type: "BOOLEAN" },
    inappropriate: { type: "BOOLEAN" },
  },
  required: ["question", "clue", "used_words", "natural", "inappropriate"],
};

// 아침에 몰려도 순서대로 하나씩 (PRD 결정 20)
let line: Promise<unknown> = Promise.resolve();
function inLine<T>(fn: () => Promise<T>): Promise<T> {
  const run = line.then(fn, fn);
  line = run.catch(() => {});
  return run;
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function askGemini(text: string, words: VocabRow[], attempt: number): Promise<Feedback | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const task = isSituationTask(words)
    ? "과제: 이 표현이 어울리는 상황을 문장으로 쓰기"
    : "과제: 두 단어를 모두 넣어 문장 쓰기";
  const user = [
    task,
    ...words.map((w) => `단어: ${w.word} (${w.pos}) — 뜻: ${w.meaning}`),
    `시도: ${attempt}번째 (최대 ${MAX_ATTEMPTS}번)`,
    `학생 문장: ${text}`,
  ].join("\n");

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: "user", parts: [{ text: user }] }],
    generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0.6 },
  });

  const started = Date.now();
  for (let tryNo = 0; tryNo < 3; tryNo++) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body,
        signal: AbortSignal.timeout(15000),
      });
      if (res.status === 429 || res.status >= 500) {
        // 한도 초과 → 잠깐 기다렸다 다시 (합쳐서 30초 안쪽)
        if (tryNo < 2 && Date.now() - started < 20000) {
          await wait(4000 * (tryNo + 1));
          continue;
        }
        return null;
      }
      if (!res.ok) return null;
      const data = await res.json();
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      const j = JSON.parse(raw);
      if (typeof j.question !== "string" || typeof j.clue !== "string") return null;
      const flagged = Boolean(j.inappropriate);
      return {
        question: j.question.slice(0, 300),
        clue: j.clue.slice(0, 300),
        passed: Boolean(j.used_words) && Boolean(j.natural) && !flagged,
        flagged,
        fallback: false,
      };
    } catch {
      return null;
    }
  }
  return null;
}

export async function getFeedback(text: string, words: VocabRow[], attempt: number, banned: string[]): Promise<Feedback> {
  if (findBanned(text, banned)) {
    return {
      question: "앗, 친구가 들으면 속상할 수 있는 말이 들어 있어요.",
      clue: "고운 말로 바꿔서 다시 써 볼까요? 오늘의 단어 뜻을 떠올리며 써 봐.",
      passed: false,
      flagged: true,
      fallback: true,
    };
  }
  const ai = await inLine(() => askGemini(text, words, attempt));
  if (ai?.flagged) {
    return { ...ai, question: "앗, 친구가 들으면 속상할 수 있는 표현이 있어요.", clue: ai.clue || "고운 말로 바꿔 다시 써 볼까요?" };
  }
  return ai ?? fallbackFeedback(text, words);
}
