"use client";

import { useInView } from "motion/react";
import { type ReactNode, useRef } from "react";

/**
 * The highlighter, drawn across each time it comes into view and wiped when it leaves, so it
 * replays on the way back. `delay` is in seconds. Reduced motion shows it already drawn (the global
 * rule turns the transition off).
 */
export function Sweep({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { amount: 0.5 });
  return (
    <span
      ref={ref}
      className={`mark ${inView ? "" : "mark-pending"}`}
      style={{ transitionDelay: inView ? `${delay}s` : "0s" }}
    >
      {children}
    </span>
  );
}
