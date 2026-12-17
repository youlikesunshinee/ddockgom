import Image from "next/image";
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
    <section>
      {/* 그림 아래쪽 빈 종이 부분은 잘라 내고 글은 단색 바탕에 */}
      <div className="relative w-full overflow-hidden rounded-3xl bg-paper" style={{ aspectRatio: "1344 / 580" }}>
        <Image src={img} alt={title} fill priority sizes="(max-width: 900px) 100vw, 900px" className="object-cover object-top" />
      </div>
      <div className="mt-6 flex flex-col gap-3 rounded-3xl bg-card px-6 py-6 text-xl leading-relaxed">
        {lines.map((l, k) => (
          <p key={k}>
            {l.who && <b className="mr-2 text-coat">{l.who}</b>}
            {l.who ? `"${l.text.replaceAll("{nick}", nick)}"` : l.text.replaceAll("{nick}", nick)}
          </p>
        ))}
      </div>
      <form action={action} className="mt-6 text-right">
        <SubmitButton>{button}</SubmitButton>
      </form>
    </section>
  );
}
