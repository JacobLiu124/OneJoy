"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { STEPS } from "@/lib/landing";
import { SCENES } from "./scenes";

const PHONE = "(max-width: 860px)";
const onResize = (change: () => void) => {
  const mq = matchMedia(PHONE);
  mq.addEventListener("change", change);
  return () => mq.removeEventListener("change", change);
};

/**
 * One reading day told by scroll.
 *
 * Desktop: the words scroll past on the left while one app window stays pinned on the right and
 * changes with them. Phones: nothing is pinned (a pinned window would cover the words), so each step
 * is its words with its own window underneath.
 *
 * The step nearest the middle of the screen is active; each time a step becomes active its scene
 * starts over (a new `run` remounts it). On phones the other windows show their scene's end state.
 */
export function Day() {
  // `away`: the whole section is off screen, so whichever step comes into the middle next starts
  // over, even if it's the one that was active when you left (e.g. coming back up from the FAQ).
  const [{ active, run }, setState] = useState({ active: 0, run: 0, away: true });
  const section = useRef<HTMLElement>(null);
  // Desktop: each step's words. Phones: each step's window, so a scene plays once you can see it.
  const targets = useRef<(HTMLDivElement | null)[]>([]);
  const reduced = useReducedMotion() ?? false;
  // The server can't know the screen size, so it renders the desktop layout; phones switch on load,
  // before anyone has scrolled down this far.
  const phone = useSyncExternalStore(
    onResize,
    () => matchMedia(PHONE).matches,
    () => false,
  );

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const n = targets.current.indexOf(e.target as HTMLDivElement);
          setState((now) =>
            now.active === n && !now.away ? now : { active: n, run: now.run + 1, away: false },
          );
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    targets.current.forEach((el) => el && io.observe(el));
    const leave = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) setState((now) => (now.away ? now : { ...now, away: true }));
    });
    if (section.current) leave.observe(section.current);
    return () => {
      io.disconnect();
      leave.disconnect();
    };
  }, [phone]);

  const target = (i: number) => (el: HTMLDivElement | null) => {
    targets.current[i] = el;
  };

  // A scene that plays from the start; `key={run}` remounts it each time its step becomes active.
  const playing = (i: number) => {
    const Scene = SCENES[i];
    return (
      <motion.div
        key={run}
        className="lp-scene"
        initial={reduced ? false : { opacity: 0, y: 16, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.18 } }}
        transition={{ duration: reduced ? 0 : 0.55, ease: [0.2, 0.8, 0.2, 1] }}
      >
        <Scene reduced={reduced} />
      </motion.div>
    );
  };

  if (phone) {
    return (
      <section
        ref={section}
        aria-label="A day with OneJoy"
        className="mx-auto grid max-w-xl gap-20 px-4 pb-16 sm:px-8"
      >
        {STEPS.map((step, i) => {
          const Scene = SCENES[i];
          return (
            <div key={step.clock} data-step>
              <Words step={step} />
              <div ref={target(i)} className="mt-8" data-playing={i === active || undefined}>
                <Window clock={step.clock}>
                  {i === active ? (
                    playing(i)
                  ) : (
                    <div className="lp-scene">
                      <Scene reduced />
                    </div>
                  )}
                </Window>
              </div>
            </div>
          );
        })}
      </section>
    );
  }

  return (
    <section
      ref={section}
      aria-label="A day with OneJoy"
      className="mx-auto grid max-w-[76rem] grid-cols-[1fr_1.15fr] gap-16 px-8"
    >
      <div className="pt-[20vh] pb-[30vh]">
        {STEPS.map((step, i) => (
          <div
            key={step.clock}
            ref={target(i)}
            className={`flex min-h-[80vh] flex-col justify-center transition-opacity duration-500 ${
              i === active ? "opacity-100" : "opacity-25"
            }`}
          >
            <Words step={step} />
          </div>
        ))}
      </div>

      <div className="sticky top-[12vh] z-[2] grid h-[76vh] place-items-center">
        <Window clock={STEPS[active].clock}>
          {/* "wait": the old scene fades out before the new one comes in, so the two never overlap. */}
          <AnimatePresence initial={false} mode="wait">
            {playing(active)}
          </AnimatePresence>
        </Window>
      </div>
    </section>
  );
}

function Words({ step }: { step: (typeof STEPS)[number] }) {
  return (
    <>
      <p className="text-sun-800 dark:text-sun-500 font-mono text-sm font-semibold tracking-[0.14em]">
        {step.clock}
      </p>
      <h2 className="font-display mt-3 text-[clamp(2.2rem,4vw,3.4rem)] leading-[1.04]">{step.title}</h2>
      <p className="text-muted mt-4 max-w-md text-lg">{step.body}</p>
    </>
  );
}

function Window({ clock, children }: { clock: string; children: ReactNode }) {
  return (
    <div className="lp-window">
      <div className="border-line bg-surface-2 flex h-10 items-center gap-2 border-b px-4">
        {[0, 1, 2].map((d) => (
          <i key={d} className="bg-line size-2.5 rounded-full" />
        ))}
        <span
          data-testid="window-clock"
          className="text-muted ml-auto font-mono text-[0.72rem] font-semibold"
        >
          {clock}
        </span>
      </div>
      {children}
    </div>
  );
}
