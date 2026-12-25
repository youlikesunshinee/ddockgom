"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { typing } from "./Fit";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * 처음 열 때(글꼴을 받는 동안)와 기기를 돌릴 때, 어긋난 화면 대신 안내를 보여 줌.
 * 화면이 맞춰지면 바로 사라짐. 문제가 생겨도 갇히지 않게 globals.css 에서 8초 뒤 저절로 사라짐.
 */
export default function ScreenReady() {
  const [show, setShow] = useState(true);
  const teacher = usePathname().startsWith("/teacher");

  useEffect(() => {
    let turn = 0;
    void Promise.race([document.fonts.ready, wait(3000)])
      .then(() => wait(120))
      .then(() => turn === 0 && setShow(false));

    const side = matchMedia("(orientation: landscape)");
    const onTurn = () => {
      if (typing()) return; // 자판이 올라온 것
      const me = ++turn;
      setShow(true);
      void wait(600).then(() => me === turn && setShow(false));
    };
    side.addEventListener("change", onTurn);
    return () => side.removeEventListener("change", onTurn);
  }, []);

  if (!show || teacher) return null;
  return (
    <div className="screen-ready" role="status">
      <span className="screen-ready-icon" aria-hidden>
        🔎
      </span>
      <p>
        화면을 맞추는 중이에요.
        <br />
        잠깐만 기다려 주세요.
      </p>
    </div>
  );
}
