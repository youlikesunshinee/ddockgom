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

// ── AI 없이 쓰는 기본 피드백: 학생 문장을 실제로 살펴보고 그 문장에 맞는 단서를 줌 ──

/** 받침 있으면 a, 없으면 b (은/는, 이/가, 을/를 …) */
const josa = (word: string, a: string, b: string) => {
  const c = word.normalize("NFC").charCodeAt(word.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? a : b;
};
/** ‘뜻’이라는 뜻이야 (받침에 따라 이라는/라는) */
const meaningOf = (w: VocabRow) => {
  const m = w.meaning.replace(/[.。]\s*$/, "");
  return `‘${m}’${josa(m, "이라는", "라는")}`;
};

/** 문장이 끝맺지 않았는지 ("~했다", "~요"처럼 끝나지 않고 "~해서", "주장"처럼 멈춤) */
const unfinished = (t: string) => !/(다|요|까|네|죠|지|야|어|아|라|자|걸|래|군)$/.test(t.replace(/[\s.!?~…"'”’)]+$/, ""));
/** 이유·까닭이 들어 있는지 */
const hasReason = (t: string) => /(때문|왜냐하면|그래서|해서|여서|아서|어서|니까|므로)/.test(t);
/** 때·장소가 들어 있는지 */
const hasWhenWhere = (t: string) => /(어제|오늘|내일|아침|점심|저녁|밤|주말|방학|때|에서|학교|교실|집|운동장|공원|시간)/.test(t);
/** 느낌·생각이 들어 있는지 */
const hasFeeling = (t: string) => /(기뻤|기쁘|슬펐|슬프|좋았|신났|뿌듯|속상|걱정|놀랐|생각|느꼈|느낌|마음|싶)/.test(t);

const pick = <T,>(list: T[], seed: string) => list[[...seed].reduce((n, ch) => n + ch.charCodeAt(0), 0) % list.length];

function fallbackFeedback(text: string, words: VocabRow[], attempt: number): Feedback {
  const t = text.normalize("NFC").trim();
  const len = t.replace(/\s/g, "").length;

  // 속담·사자성어: 표현이 어울리는 상황을 썼는지
  if (isSituationTask(words)) {
    const w = words.find((x) => isIdiom(x.pos)) ?? words[0];
    if (len < 10) {
      return {
        question: "좋은 시작이에요! 언제, 누가, 무엇을 했는지 조금 더 자세히 써 볼까요?",
        clue: `「${w.word}」${josa(w.word, "은", "는")} ${meaningOf(w)} 뜻이야. 이런 일이 생긴 장면을 한 가지 떠올려 써 봐.`,
        passed: false,
        flagged: false,
        fallback: true,
      };
    }
    if (unfinished(t)) {
      return {
        question: "장면이 떠올라요! 그런데 문장이 중간에 멈춘 것 같아요. 끝까지 마무리해 볼까요?",
        clue: "마지막을 ‘~했다.’, ‘~였다.’처럼 끝맺으면 이야기가 딱 완성돼.",
        passed: false,
        flagged: false,
        fallback: true,
      };
    }
    return {
      question: "상황을 문장으로 잘 그려 냈어요! 이 표현과 어떤 점이 닮았는지 스스로 설명할 수 있나요?",
      clue: `「${w.word}」${josa(w.word, "은", "는")} ${meaningOf(w)} 뜻이지? 네 장면에서 딱 그 부분이 어디인지 짚어 봐. 그 부분을 한마디 더 보태면 완벽해!`,
      passed: true,
      flagged: false,
      fallback: true,
    };
  }

  // 두 단어 넣어 문장 쓰기
  if (len < 6) {
    return {
      question: "좋은 시작이에요! 이제 두 단어를 넣어서 누가 무엇을 했는지 한 문장으로 써 볼까요?",
      clue: `「${words[0].word}」${josa(words[0].word, "은", "는")} ${meaningOf(words[0])} 뜻이야. 이 뜻이 어울리는 장면을 떠올려 봐.`,
      passed: false,
      flagged: false,
      fallback: true,
    };
  }
  const missing = words.filter((w) => !usesWord(t, w.word));
  if (missing.length === words.length) {
    const [a, b] = words;
    const names = b ? `「${a.word}」${josa(a.word, "과", "와")} 「${b.word}」${josa(b.word, "이", "가")} 둘 다` : `「${a.word}」${josa(a.word, "이", "가")}`;
    return {
      question: `문장을 끝까지 잘 썼어요! 그런데 ${names} 아직 안 보여요. 넣어 볼까요?`,
      clue: `「${a.word}」${josa(a.word, "은", "는")} ${meaningOf(a)} 뜻이야. 이 뜻이 어울리는 장면부터 떠올려 봐.`,
      passed: false,
      flagged: false,
      fallback: true,
    };
  }
  if (missing.length > 0) {
    const m = missing[0];
    const used = words.find((w) => w !== m)!;
    return {
      question: `「${used.word}」${josa(used.word, "은", "는")} 잘 넣었어요! 「${m.word}」도 같은 문장에 넣어 볼까요?`,
      clue: `「${m.word}」${josa(m.word, "은", "는")} ${meaningOf(m)} 뜻이야. 「${used.word}」 장면에서 이런 일이 함께 일어날 수 있을지 생각해 봐.`,
      passed: false,
      flagged: false,
      fallback: true,
    };
  }
  if (unfinished(t)) {
    return {
      question: "두 단어를 모두 넣었어요! 그런데 문장이 중간에서 멈춘 것 같아요. 끝까지 마무리해 볼까요?",
      clue: "마지막을 ‘~했다.’, ‘~이다.’처럼 끝맺으면 문장이 딱 완성돼.",
      passed: attempt >= MAX_ATTEMPTS,
      flagged: false,
      fallback: true,
    };
  }
  // 통과: 이미 들어 있는 것 말고, 아직 없는 것 하나를 더 해 보라고 (매번 같은 말 대신)
  const tips: string[] = [];
  if (!hasReason(t)) tips.push("‘~해서’나 ‘~때문에’를 붙이면 왜 그런지까지 드러나서 더 멋져져.");
  if (!hasWhenWhere(t)) tips.push("‘언제’나 ‘어디에서’를 하나 넣으면 장면이 눈앞에 그려져.");
  if (!hasFeeling(t)) tips.push("그때의 마음(기뻤다, 뿌듯했다…)을 한마디 붙이면 문장에 온기가 생겨.");
  if (tips.length === 0) tips.push("이유, 장면, 마음까지 다 들어 있어! 진짜 탐정 보고서 같아.");
  return {
    question: pick(
      [
        "두 단어를 모두 알맞게 넣어 문장을 완성했어요! 멋져요.",
        "두 단어가 한 문장 안에서 자연스럽게 이어졌어요! 훌륭해요.",
        "단서 두 개를 한 문장에 쏙 넣었네요! 아주 잘했어요.",
      ],
      t,
    ),
    clue: pick(tips, t),
    passed: true,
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
- clue: 별햄이의 단서(반말, 친구처럼). 반드시 이 학생 문장에서 실제로 문제가 되는 곳 하나만 짚는다.
  · 단어가 빠졌으면: 빠진 단어의 뜻을 쉬운 말로 알려 주고, 학생이 쓴 장면에 어떻게 이어 붙일지 떠올리게 한다.
  · 단어 뜻과 맞지 않게 썼으면: 그 단어를 문장에서 가리키며 원래 뜻을 쉬운 말로 다시 알려 준다.
  · 앞뒤가 안 맞거나 문장이 끊겼으면: 그 부분을 가리켜 준다.
  · 통과면: 이 문장에 아직 없는 것(이유, 때나 장소, 마음 중 하나)을 더하는 팁 1문장. 이미 들어 있는 것을 하라고 하지 않는다.
  · 어느 문장에나 붙일 수 있는 뻔한 말("뜻을 다시 읽어 봐", "더 자세히 써 봐")만 쓰지 않는다. 학생 문장 속 낱말을 하나 이상 꼭 언급한다.
  · 1~2문장. 고친 문장 전체를 대신 써 주지 않는다.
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
  return ai ?? fallbackFeedback(text, words, attempt);
}
