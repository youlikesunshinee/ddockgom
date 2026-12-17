"use client";

import { useEffect } from "react";
import { sfx } from "@/lib/sound";

/** 수사 완료 화면이 뜨면 축하 팡파르 한 번 */
export default function FinishSound() {
  useEffect(() => sfx("finish", 0.2), []);
  return null;
}
