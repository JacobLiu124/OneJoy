"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { STEPS } from "@/lib/landing";
import { SCENES } from "./scenes";

/**
 * One reading day told by scroll. The words scroll past on the left while one app window stays
 * pinned on the right and changes with them. The step nearest the middle of the screen is active;
 * each time a step becomes active its scene starts over (a new `run` remounts it).
 */
export function Day() {
  // `away`: the whole section is off screen, so whichever step comes into the middle next starts
  // over, even if it's the one that was active when you left (e.g. coming back up from the FAQ).
  const [{ active, run }, setState] = useState({ active: 0, run: 0, away: true });
  const section = useRef<HTMLElement>(null);
  const steps = useRef<(HTMLDivElement | null)[]>([]);
  const reduced = useReducedMotion() ?? false;

  useEffect(() => {
    // On phones the window is pinned over the top half, so the words are read lower down.
    const phone = matchMedia("(max-width: 860px)").matches;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const n = steps.current.indexOf(e.target as HTMLDivElement);
          setState((now) =>
            now.active === n && !now.away ? now : { active: n, run: now.run + 1, away: false },
          );
        }
      },
      { rootMargin: phone ? "-72% 0px -18% 0px" : "-45% 0px -45% 0px" },
    );
    steps.current.forEach((el) => el && io.observe(el));
    const leave = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) setState((now) => (now.away ? now : { ...now, away: true }));
    });
    if (section.current) leave.observe(section.current);
    return () => {
      io.disconnect();
      leave.disconnect();
    };
  }, []);

  const Scene = SCENES[active];
  return (
    <section
      ref={section}
      aria-label="A day with OneJoy"
      className="mx-auto grid max-w-[76rem] gap-16 px-4 min-[861px]:grid-cols-[1fr_1.15fr] sm:px-8"
    >
      <div className="pb-[30vh] min-[861px]:pt-[20vh]">
        {STEPS.map((step, i) => (
          <div
            key={step.clock}
            ref={(el) => {
              steps.current[i] = el;
            }}
            className={`flex min-h-[70vh] flex-col justify-end pb-16 transition-opacity duration-500 min-[861px]:min-h-[80vh] min-[861px]:justify-center min-[861px]:pb-0 ${
              i === active ? "opacity-100" : "opacity-25"
            }`}
          >
            <p className="text-sun-800 dark:text-sun-500 font-mono text-sm font-semibold tracking-[0.14em]">
              {step.clock}
            </p>
            <h2 className="font-display mt-3 text-[clamp(2.2rem,4vw,3.4rem)] leading-[1.04]">{step.title}</h2>
            <p className="text-muted mt-4 max-w-md text-lg">{step.body}</p>
          </div>
        ))}
      </div>

      <div className="sticky top-[4.5rem] z-[2] -order-1 grid h-[52vh] place-items-center min-[861px]:top-[12vh] min-[861px]:order-none min-[861px]:h-[76vh]">
        <div className="lp-window">
          <div className="border-line bg-surface-2 flex h-10 items-center gap-2 border-b px-4">
            {[0, 1, 2].map((d) => (
              <i key={d} className="bg-line size-2.5 rounded-full" />
            ))}
            <span
              data-testid="window-clock"
              className="text-muted ml-auto font-mono text-[0.72rem] font-semibold"
            >
              {STEPS[active].clock}
            </span>
          </div>
          <AnimatePresence initial={false}>
            <motion.div
              key={run}
              className="lp-scene"
              initial={reduced ? false : { opacity: 0, y: 16, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.55, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <Scene reduced={reduced} />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
