// 3단계 빈칸 문제 만들기 (PRD 6.5)
// - 예문 속 모양 그대로 빈칸을 만들고, 보기도 같은 모양으로 맞춥니다.
// - 자동으로 맞추기 어려운 활용형은 data/stage3-manual.json 의 직접 쓴 값을 씁니다.

export const BLANK = "{{빈칸}}";

// ── 한글 받침 ────────────────────────────────────────────────
const jong = (ch) => {
  const c = ch.charCodeAt(0) - 0xac00;
  return c >= 0 && c < 11172 ? c % 28 : -1;
};
/** 받침 종류: 0 없음, 1 ㄹ, 2 그 밖의 받침, -1 한글 아님 */
export const batchimClass = (word) => {
  const j = jong(word.at(-1));
  return j < 0 ? -1 : j === 0 ? 0 : j === 8 ? 1 : 2;
};

// ── 같은 결과가 나오는 난수 (학년·번호로 씨앗) ─────────────────
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
function shuffle(arr, rand) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const POS_GROUP = (pos) => (pos === "수사" ? "명사" : pos);
const stemOf = (w) => w.replace(/다$/, "");
const PUNCT = /[.,!?"'”’)…]+$/;

/** 범주 이름이 같거나 한 조각이라도 겹치면 비슷한 범주 (예: 감정·심리 ↔ 감정·인간 관계)
 *  비슷한 범주의 말은 둘 다 정답처럼 읽힐 수 있어 보기에서 뺍니다. */
const catParts = (c) => c.split("·").map((s) => s.trim());
function similarCategory(a, b) {
  const pa = catParts(a);
  return a === b || catParts(b).some((p) => pa.includes(p));
}

// 속담·관용 표현·사자성어는 범주 이름이 곧 종류라서 범주로 거르지 않음
const IDIOM = new Set(["속담", "관용 표현", "사자성어"]);

/** 범주 거르기 단계: 1 비슷한 범주 제외 → 2 같은 학년·같은 범주만 제외 → 3 거르지 않음 */
const categoryOk = (level, o, v) =>
  level === 1 ? !similarCategory(o.category, v.category)
  : level === 2 ? !(o.grade === v.grade && o.category === v.category)
  : true;

/** 보기 후보 고르기: 같은 품사, (되도록) 다른 범주, 예문에 없는 단어. 모자라면 가까운 학년, 그다음 범주 조건을 풀어 가며 */
function pickDistractors(v, vocab, sentence, rand, accept, n = 3) {
  const grades = [v.grade, v.grade - 1, v.grade + 1, v.grade - 2, v.grade + 2].filter((g) => g >= 1 && g <= 6);
  const levels = IDIOM.has(v.pos) ? [3] : [1, 2, 3];
  const chosen = [];
  for (const level of levels) {
    for (const g of grades) {
      const pool = vocab.filter(
        (o) =>
          o.grade === g &&
          POS_GROUP(o.pos) === POS_GROUP(v.pos) &&
          o.word !== v.word &&
          categoryOk(level, o, v) &&
          !sentence.includes(o.word) &&
          !o.word.includes(v.word) &&
          !v.word.includes(o.word) &&
          accept(o),
      );
      for (const o of shuffle(pool, rand)) {
        if (chosen.length >= n) break;
        if (!chosen.some((c) => c.word === o.word)) chosen.push(o);
      }
      if (chosen.length >= n) return chosen;
    }
  }
  return chosen;
}

function finish(v, sentence, surface, distractorForms, method, rand) {
  if (distractorForms.length < 3) return null;
  const options = shuffle([surface, ...distractorForms.slice(0, 3)], rand);
  return {
    grade: v.grade,
    no: v.no,
    blanked: sentence,
    answer_form: surface,
    options,
    answer_index: options.indexOf(surface) + 1,
    method,
    reviewed: false,
  };
}

/** 한 단어의 3단계 문제. 자동으로 못 만들면 null */
export function makeStage3(v, vocab) {
  const rand = rng(v.grade * 1000 + v.no);
  const ex = v.example;
  const group = POS_GROUP(v.pos);

  // ① 예문에 원형이 그대로 있음
  if (ex.includes(v.word)) {
    const sentence = ex.split(v.word).join(BLANK); // 두 번 나오면 둘 다 빈칸
    if (group === "명사" || group === "사자성어") {
      // 뒤에 받침 따라 바뀌는 조사(은/는, 이/가, 을/를 …)가 붙으면
      // 그 조사로 정답이 티 나지 않게 받침 종류가 같은 단어만 고름
      const after = ex.slice(ex.indexOf(v.word) + v.word.length);
      const sensitive = /^(은|는|이|가|을|를|과|와|으로|로|였|라|나|랑|야|예요)/.test(after);
      const bc = batchimClass(v.word);
      const ds = pickDistractors(v, vocab, ex, rand, (o) => !sensitive || batchimClass(o.word) === bc);
      return finish(v, sentence, v.word, ds.map((d) => d.word), "원형·받침 맞춤", rand);
    }
    const ds = pickDistractors(v, vocab, ex, rand, () => true);
    return finish(v, sentence, v.word, ds.map((d) => d.word), "원형", rand);
  }

  // ② 활용형: 바뀐 모양(어절)을 찾아 빈칸으로
  const parts = v.word.split(" ");
  const head = parts.slice(0, -1).join(" ");
  const last = parts.at(-1);
  const lastStem = stemOf(last);
  const prefix = head ? head + " " : "";
  const tokens = ex.split(/\s+/);
  let surface = null;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i].replace(PUNCT, "");
    const before = tokens.slice(Math.max(0, i - (parts.length - 1)), i).join(" ");
    if ((head ? before === head : true) && (tok.startsWith(lastStem) || tok.startsWith(lastStem.slice(0, -1)))) {
      surface = prefix + tok;
      break;
    }
  }
  if (!surface || !ex.includes(surface)) return null;
  const sentence = ex.replace(surface, BLANK);
  const tokenLast = surface.slice(prefix.length);

  // ②-1 "-하다" 낱말: 하다 부분만 바뀌므로 다른 -하다 낱말에 같은 끝을 붙임
  if (last.endsWith("하다") && parts.length === 1) {
    const x = last.slice(0, -2);
    if (tokenLast.startsWith(x) && /^[하한할함합해했]/.test(tokenLast.slice(x.length))) {
      const tail = tokenLast.slice(x.length);
      const ds = pickDistractors(v, vocab, ex, rand, (o) => o.word.endsWith("하다") && !o.word.includes(" "));
      return finish(v, sentence, surface, ds.map((d) => d.word.slice(0, -2) + tail), "자동·하다", rand);
    }
  }

  // ②-2 어간 + 자음으로 시작하는 끝(고·게·기·지·던·도록): 어떤 낱말이든 그대로 붙음
  if (tokenLast.startsWith(lastStem)) {
    const tail = tokenLast.slice(lastStem.length);
    if (/^(고|게|기|지|던|도록)/.test(tail)) {
      const ds = pickDistractors(v, vocab, ex, rand, (o) => o.word.endsWith("다"));
      return finish(v, sentence, surface, ds.map((d) => stemOf(d.word) + tail), "자동·어미", rand);
    }
  }
  return null;
}

/** 직접 쓴 값으로 문제 만들기. manual = { surface, options: [오답 3개] } */
export function makeStage3Manual(v, m) {
  const rand = rng(v.grade * 1000 + v.no);
  if (!v.example.includes(m.surface)) throw new Error(`${v.grade}-${v.no}: 예문에 '${m.surface}'가 없습니다.`);
  return finish(v, v.example.replace(m.surface, BLANK), m.surface, m.options, "직접", rand);
}
