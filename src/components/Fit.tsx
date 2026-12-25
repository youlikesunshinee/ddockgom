"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

const MIN = 0.7; // 이보다 더 줄이면 글씨가 작아 읽기 어려우니, 그 뒤로는 위아래로 넘겨 보게 둠
const useIsoLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** 글을 쓰는 중이면 태블릿 자판 때문에 화면이 줄어든 것이라 다시 맞추지 않음 */
export const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? "");

/**
 * 내용이 화면 높이보다 길면 딱 들어갈 만큼만 줄임 (버튼이 화면 밖으로 나가지 않게).
 * 휴대폰처럼 좁은 화면은 글씨가 너무 작아지므로 줄이지 않고 그대로 넘겨 봄.
 */
export default function Fit({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useIsoLayout(() => {
    const box = ref.current;
    if (!box) return;
    let width = 0;
    const fit = () => {
      const root = document.documentElement; // 넘친 그림까지 세는 innerWidth 대신 진짜 화면 크기
      if (typing() && root.clientWidth === width) return;
      width = root.clientWidth;
      const pad = getComputedStyle(box.parentElement!);
      const room = root.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom);
      let z = 1;
      box.style.setProperty("zoom", "1");
      if (width < 640) return;
      while (z > MIN && box.getBoundingClientRect().height > room) {
        z = Math.max(MIN, z - 0.02);
        box.style.setProperty("zoom", z.toFixed(2));
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      removeEventListener("resize", fit);
    };
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
