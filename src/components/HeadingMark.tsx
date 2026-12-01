"use client";

import { useEffect, useState } from "react";

/**
 * The big heading's highlight. When what you read changes, the yellow sweeps across it from left to
 * right; on later visits the same day it's simply there. (The sweep is the `.mark` transition;
 * reduced motion turns it off.)
 */
export function HeadingMark({ text, day }: { text: string; day: string }) {
  const [state, setState] = useState<"pending" | "sweep" | "instant">("pending");
  useEffect(() => {
    const key = `onejoy:heading:${day}`;
    let seen: string | null = null;
    try {
      seen = sessionStorage.getItem(key);
      sessionStorage.setItem(key, text);
    } catch {
      // Storage can be unavailable (private windows); then it just sweeps.
    }
    const frame = requestAnimationFrame(() => setState(seen === text ? "instant" : "sweep"));
    return () => cancelAnimationFrame(frame);
  }, [text, day]);
  return (
    <span
      className={`mark ${state === "pending" ? "mark-pending" : state === "instant" ? "transition-none" : ""}`}
    >
      {text}
    </span>
  );
}
