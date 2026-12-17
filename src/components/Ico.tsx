/** 글씨가 있는 아이콘 버튼 속 모양: 아이콘(조금 크게) + 글씨. after 면 아이콘이 뒤에 */
export default function Ico({ i, after, children }: { i: string; after?: boolean; children: React.ReactNode }) {
  const icon = (
    <span aria-hidden className="text-[1.3em] leading-none">
      {i}
    </span>
  );
  return (
    <span className="inline-flex items-center gap-2">
      {!after && icon}
      <span>{children}</span>
      {after && icon}
    </span>
  );
}

/** 머리줄용: 아이콘 위, 글씨 아래 (작은 앱 아이콘 모양) */
export function IcoTile({ i, children }: { i: string; children: React.ReactNode }) {
  return (
    <span className="flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 leading-none transition hover:bg-paper active:scale-95">
      <span aria-hidden className="text-2xl">
        {i}
      </span>
      <span className="text-xs font-bold">{children}</span>
    </span>
  );
}
