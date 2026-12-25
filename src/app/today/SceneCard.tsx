import Image from "next/image";
import { phrases } from "@/components/Phrases";
import { markNick } from "@/lib/nick";
import Ico from "@/components/Ico";
import { SubmitButton } from "./parts";

type Line = { readonly who?: string; readonly text: string };

/** 큰 그림 + 대사 + 버튼 하나 (시작 이야기·특별 장면 공통 모양) */
export default function SceneCard({
  img,
  title,
  lines,
  nick,
  button,
  action,
}: {
  img: string;
  title: string;
  lines: readonly Line[];
  nick: string;
  button: string;
  action: () => Promise<void>;
}) {
  return (
    <section className="mx-auto max-w-3xl">
      {/* 그림 아래쪽 빈 종이 부분은 잘라 내고 글은 단색 바탕에 */}
      <div className="relative w-full overflow-hidden rounded-3xl bg-paper wide:mx-auto wide:w-[106vh] wide:max-w-full" style={{ aspectRatio: "1344 / 580" }}>
        <Image src={img} alt={title} fill priority sizes="(max-width: 900px) 100vw, 900px" className="object-cover object-top" />
      </div>
      {/* 시작 이야기와 같은 대사 글꼴, 문장·쉼표에서 먼저 줄바꿈 후 길이 맞춤 */}
      <div className="bubble-text mt-6 flex flex-col gap-3 rounded-3xl bg-card px-6 py-6 wide:mt-4 wide:py-4 text-center text-xl leading-relaxed">
        {lines.map((l, k) => {
          const text = l.text.replaceAll("{nick}", markNick(nick));
          return (
            <p key={k} className={l.who ? "text-left" : "text-center"}>
              {l.who && <b className="mr-2 text-coat">{l.who}</b>}
              {phrases(l.who ? `"${text}"` : text)}
            </p>
          );
        })}
      </div>
      <form action={action} className="mt-6 text-right wide:mt-4">
        <SubmitButton>
          <Ico i="🔎">{button}</Ico>
        </SubmitButton>
      </form>
    </section>
  );
}
