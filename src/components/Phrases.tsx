import { Children, Fragment, isValidElement, type ReactNode } from "react";
import { NICK_MARK } from "@/lib/nick";

/** 학생 별명: 다른 글꼴·색으로 눈에 띄게 */
export function Nick({ children }: { children: ReactNode }) {
  return <span className="nick">{children}</span>;
}

/** markNick() 으로 표시해 둔 별명만 <Nick> 으로 바꿔 보여 줌 */
function marked(raw: string): ReactNode {
  const text = raw.replace(/([」’”])(?=[가-힣])/g, "$1\u2060"); // 닫는 따옴표와 조사(「광복」이)가 다른 줄로 떨어지지 않게
  if (!text.includes(NICK_MARK)) return text;
  return text.split(NICK_MARK).map((part, i) => (i % 2 ? <Nick key={i}>{part}</Nick> : part || null));
}

// 긴 글 줄바꿈 규칙
//  1) 문장 끝(. ! ? ~ …)에서 먼저 나눔  2) 그래도 길면 쉼표에서 나눔
//  3) 그래도 길면 띄어쓰기 단위로, 줄 길이가 비슷하게 (낱말 중간은 안 자름)
// 덩어리마다 inline-block 으로 감싸서, 한 줄에 다 들어가면 한 줄 그대로,
// 안 들어가면 덩어리 경계에서 먼저 줄이 바뀝니다.

const SENTENCE = /(?<=[.!?~…])\s+/;
const CLAUSE = /(?<=,)\s+/;

function split(text: string): ReactNode {
  // 앞뒤 띄어쓰기는 덩어리 밖에 둠 (안에 두면 사라져서 "탐정은1학년"처럼 붙어 버림)
  const lead = text.match(/^\s*/)![0];
  const trail = text.slice(lead.length).match(/\s*$/)![0];
  const body = text.slice(lead.length, text.length - trail.length);
  if (!body) return text;
  return (
    <>
      {lead && " "}
      {splitBody(body)}
      {trail && " "}
    </>
  );
}

function splitBody(text: string): ReactNode {
  const sentences = text.split(SENTENCE).filter(Boolean);
  return sentences.map((s, i) => {
    const clauses = s.split(CLAUSE).filter(Boolean);
    return (
      <Fragment key={i}>
        {i > 0 && " "}
        <span className="phrase">
          {clauses.length === 1
            ? marked(s)
            : clauses.map((c, k) => (
                <Fragment key={k}>
                  {k > 0 && " "}
                  <span className="phrase">{marked(c)}</span>
                </Fragment>
              ))}
        </span>
      </Fragment>
    );
  });
}

/** 글(또는 글이 섞인 내용)을 문맥 단위로 나눠 보여 줌 */
export function phrases(node: ReactNode): ReactNode {
  if (typeof node === "string") return split(node);
  if (!Array.isArray(node)) return node;
  // {nick} 탐정, … 처럼 조각난 글은 이어 붙인 다음 나눔 (그림·굵은 글씨는 그대로)
  const out: ReactNode[] = [];
  let buf = "";
  const flush = () => {
    if (buf) out.push(<Fragment key={out.length}>{split(buf)}</Fragment>);
    buf = "";
  };
  for (const c of Children.toArray(node)) {
    if (typeof c === "string" || typeof c === "number") buf += String(c);
    else {
      flush();
      out.push(isValidElement(c) ? c : null);
    }
  }
  flush();
  return out;
}

export default function Phrases({ children }: { children: ReactNode }) {
  return <>{phrases(children)}</>;
}
