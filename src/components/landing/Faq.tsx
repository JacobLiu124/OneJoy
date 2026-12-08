"use client";

import { useReducedMotion } from "motion/react";
import { type MouseEvent, useRef } from "react";

const QUESTIONS = [
  { q: "Is it free?", a: "Yes. No ads, no subscription, nothing to unlock." },
  {
    q: "Do I need a certain Bible?",
    a: "No. Read whatever you read. Quotes you share show the NIV, from YouVersion.",
  },
  {
    q: "Who sees what I post?",
    a: "Only the groups you pick, or the global thread if you choose it. Logging alone shares nothing.",
  },
  { q: "Can my church have its own group?", a: "Yes. Make it private and share an invite link." },
];

const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

/**
 * One question. It's a native <details>, so it works without JavaScript; with it, the answer slides
 * open and closed instead of snapping, and a click mid-way turns it around.
 */
function Question({ q, a, open = false }: { q: string; a: string; open?: boolean }) {
  const details = useRef<HTMLDetailsElement>(null);
  const answer = useRef<HTMLParagraphElement>(null);
  const opening = useRef(open); // where it's heading, which can change mid-animation
  const anim = useRef<Animation | null>(null);
  const reduced = useReducedMotion();

  const toggle = (e: MouseEvent) => {
    e.preventDefault();
    const d = details.current;
    const p = answer.current;
    if (!d || !p) return;
    opening.current = !opening.current;
    const now = getComputedStyle(p);
    const from = d.open ? { height: now.height, marginTop: now.marginTop, opacity: now.opacity } : null;
    anim.current?.cancel();
    d.open = true;
    const shut = { height: "0px", marginTop: "0px", opacity: "0" };
    const full = { height: `${p.offsetHeight}px`, marginTop: getComputedStyle(p).marginTop, opacity: "1" };
    // Web Animations rather than motion here: when it ends the answer goes back to its natural size,
    // with no inline styles left behind.
    anim.current = p.animate([from ?? shut, opening.current ? full : shut], {
      duration: reduced ? 0 : opening.current ? 380 : 300,
      easing: EASE,
    });
    anim.current.onfinish = () => {
      if (!opening.current) d.open = false;
    };
  };

  return (
    <details ref={details} open={open} className="border-line border-t py-4">
      <summary
        onClick={toggle}
        className="font-scripture flex cursor-pointer justify-between gap-4 text-[1.05rem] font-semibold"
      >
        {q}
      </summary>
      <p ref={answer} className="text-muted mt-2 overflow-hidden">
        {a}
      </p>
    </details>
  );
}

export function Faq() {
  return (
    <section aria-labelledby="faq" className="lp-faq mx-auto max-w-[46rem] px-8 pb-24">
      <p className="text-muted text-center font-mono text-xs font-medium tracking-[0.16em]">FAQ</p>
      <h2
        id="faq"
        className="font-display mt-3 mb-10 text-center text-[clamp(2.2rem,4.4vw,3.4rem)] leading-[1.05]"
      >
        Before you sign up
      </h2>
      {QUESTIONS.map(({ q, a }, i) => (
        <Question key={q} q={q} a={a} open={i === 0} />
      ))}
    </section>
  );
}
