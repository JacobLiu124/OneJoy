"use client";

import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { CHAPTERS, shuffled } from "@/lib/landing";

/** Each scene starts fresh every time its step becomes active. `reduced` shows its end state. */
export type SceneProps = { reduced: boolean };

const label = "font-mono text-[0.7rem] font-medium tracking-[0.14em] text-muted";

type Wait = (ms: number) => Promise<void>;

/**
 * Runs a scene's script once, after mount. When the scene is left (unmounted) its timers are
 * cleared, so a script that is mid-way simply stops. Reduced motion skips it: the scene renders its
 * end state instead.
 */
function useScript(reduced: boolean, script: (wait: Wait) => Promise<void>) {
  const timers = useRef(new Set<number>());
  // A scene that's leaving stays mounted while it fades out; stop its script the moment it starts.
  const present = useIsPresent();
  const stop = () => {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current.clear();
  };
  useEffect(() => {
    if (!present) stop();
  }, [present]);
  useEffect(() => {
    if (reduced) return;
    const wait: Wait = (ms) =>
      new Promise((done) => {
        const t = window.setTimeout(() => {
          timers.current.delete(t);
          done();
        }, ms);
        timers.current.add(t);
      });
    void script(wait);
    return stop;
    // The script runs once per mount; a new run of the step remounts the scene.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** 6:40 AM: your own paper Bible, open at Psalm 23, and a highlighter across verse 4. */
export function PaperScene({ reduced }: SceneProps) {
  const [inked, setInked] = useState(false);
  useScript(reduced, async (wait) => {
    await wait(30);
    setInked(true);
  });
  return (
    <>
      <div className="lp-paper">
        <div>
          <h3>PSALM 23</h3>
          <sup>1</sup> The LORD is my shepherd, I lack nothing. <sup>2</sup> He makes me lie down in green
          pastures, he leads me beside quiet waters, <sup>3</sup> he refreshes my soul.
        </div>
        <div>
          <h3>PSALM 23</h3>
          <sup>4</sup> Even though I walk through the darkest valley,{" "}
          <span className={`lp-pen ${inked ? "on" : ""}`}>I will fear no evil, for you are with me;</span>{" "}
          your rod and your staff, they comfort me.
        </div>
      </div>
      <div className="bg-ink text-bg absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 font-mono text-[0.62rem] font-medium tracking-[0.12em] whitespace-nowrap">
        YOUR BIBLE · NOT OURS
      </div>
    </>
  );
}

const WEEK = ["S", "M", "T", "W", "T", "F", "S"];

/** 6:58 AM: Today, and one tap on Log Read. */
export function TodayScene({ reduced }: SceneProps) {
  const [pressed, setPressed] = useState(false);
  const [ripple, setRipple] = useState(false);
  const [logged, setLogged] = useState(reduced);
  useScript(reduced, async (wait) => {
    await wait(700);
    setPressed(true);
    setRipple(true);
    await wait(140);
    setPressed(false);
    setLogged(true);
  });
  return (
    <>
      <p className={label}>MONDAY 7 DECEMBER</p>
      <p className="font-display mt-2 mb-6 text-[2rem] min-[861px]:text-[2.4rem]">Today</p>
      <div className={`lp-log ${pressed ? "pressed" : ""}`}>
        {ripple && <span className="lp-ripple" />}
        {logged ? "Read today ✓" : "Log Read"}
      </div>
      <div
        className={`border-line mt-4 rounded-xl border p-4 text-[0.95rem] transition duration-400 ${
          logged ? "opacity-100" : "-translate-y-2 opacity-0"
        }`}
      >
        <span className="text-muted font-mono text-[0.62rem] font-semibold tracking-[0.12em]">
          WHAT YOU READ
        </span>
        <br />
        Psalm 23
      </div>
      <div className="mt-6 flex gap-1 min-[861px]:gap-2">
        {WEEK.map((d, i) => (
          <div
            key={i}
            className="text-muted grid justify-items-center gap-1 font-mono text-[0.6rem] font-medium"
          >
            <i
              className={`size-6 rounded-full border-[1.5px] transition-all duration-400 min-[861px]:size-[1.9rem] ${
                i === 0 || (i === 1 && logged) ? "border-sun-600 bg-sun-500" : "border-line"
              } ${i === 1 ? "shadow-[0_0_0_3px_var(--soft)]" : ""}`}
            />
            {d}
          </div>
        ))}
      </div>
    </>
  );
}

const BEFORE = "“For you are with me.” Not near me. ";
const QUOTE = "@psalm23:4";

/** 7:02 AM: a reflection with an @ quote, which becomes a link, and the verse's card. */
export function ReflectScene({ reduced }: SceneProps) {
  const [typed, setTyped] = useState(reduced ? BEFORE.length + QUOTE.length : 0);
  const [linked, setLinked] = useState(reduced);
  const [card, setCard] = useState(reduced);
  useScript(reduced, async (wait) => {
    for (let n = 1; n <= BEFORE.length + QUOTE.length; n++) {
      const speed = n <= BEFORE.length ? 28 : 70;
      await wait(speed + Math.random() * speed);
      setTyped(n);
      if (n === BEFORE.length) await wait(250);
    }
    await wait(450);
    setLinked(true);
    await wait(500);
    setCard(true);
  });
  const plain = BEFORE.slice(0, typed);
  const at = QUOTE.slice(0, Math.max(0, typed - BEFORE.length));
  return (
    <div className="border-line bg-surface relative mt-2 rounded-2xl border px-5 pt-4 pb-5">
      <p className="text-muted font-mono text-[0.66rem] font-semibold tracking-[0.12em]">YOUR REFLECTION</p>
      <p className="mt-2.5 min-h-[4.8em] text-[1.05rem] whitespace-pre-wrap">
        {plain}
        {linked ? (
          <span className="lp-quote-link">Psalm 23:4</span>
        ) : (
          <span className="text-accent font-mono text-[0.95em]">{at}</span>
        )}
        {/* The caret blinks only while typing. */}
        {!card && !reduced && <span className="lp-caret" />}
      </p>
      <p className="text-muted mt-2 text-xs">Quote a passage with @, like @john3:16.</p>
      <AnimatePresence>
        {card && (
          <motion.div
            className="lp-card"
            initial={reduced ? false : { opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <p className="lp-card-ref">PSALM 23:4 NIV</p>
            <p className="my-3 text-base leading-relaxed">
              Even though I walk through the darkest valley, I will fear no evil, for you are with me; your
              rod and your staff, they comfort me.
            </p>
            <div className="lp-card-foot">
              <span>
                The Holy Bible, New International Version® NIV® Copyright © 1973, 1978, 1984, 2011 by Biblica,
                Inc.®
              </span>
              <span className="lp-card-more">Read More ↗</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** 12:30 PM: the group sees it and prays. */
export function GroupScene({ reduced }: SceneProps) {
  const [prays, setPrays] = useState(reduced ? 6 : 2);
  useScript(reduced, async (wait) => {
    for (let n = 3; n <= 6; n++) {
      await wait(500);
      setPrays(n);
    }
  });
  return (
    <>
      <p className={label}>TUESDAY GROUP · 6 MEMBERS</p>
      <Post who="You" initials="YOU" mine meta="7:02 AM · Psalm 23">
        &ldquo;For you are with me.&rdquo; Not near me. With me. Holding onto{" "}
        <span className="decoration-sun-500 underline decoration-[3px]">Psalm 23:4</span> today.
        <span className="text-muted mt-2 flex gap-5 font-mono text-[0.72rem] font-medium">
          <span className="text-ink">
            🙏 Pray ·{" "}
            <span key={prays} className={prays > 2 ? "lp-roll" : ""}>
              {prays}
            </span>
          </span>
          <span>💬 Reply · 3</span>
        </span>
      </Post>
      <Post who="Ruth" initials="RM" meta="12:28 PM">
        Praying for you today. Scan went well, by the way!
      </Post>
    </>
  );
}

function Post({
  who,
  initials,
  meta,
  mine = false,
  children,
}: {
  who: string;
  initials: string;
  meta: string;
  mine?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="border-line border-b py-4">
      <div className="flex items-center gap-2 text-[0.9rem]">
        <span
          className={`grid size-8 place-items-center rounded-full font-mono text-[0.62rem] font-semibold ${
            mine ? "bg-sun-100 text-ink dark:bg-sun-500/15" : "bg-accent-soft text-accent"
          }`}
        >
          {initials}
        </span>
        <b className="font-semibold">{who}</b>
        <span className="text-muted font-mono text-[0.66rem] font-medium">{meta}</span>
      </div>
      <div className="mt-2 ml-10">{children}</div>
    </div>
  );
}

/**
 * 9:40 PM: Your Bible, Genesis to Revelation. Books fill in a random order, the way real reading
 * jumps around: highlighted while you're in one, green once it's finished.
 */
export function BibleScene({ reduced }: SceneProps) {
  // 0 unread, 1 reading, 2 finished
  const [cells, setCells] = useState<number[]>(() => CHAPTERS.map(() => (reduced ? 2 : 0)));
  const set = (i: number, v: number) => setCells((c) => c.map((x, k) => (k === i ? v : x)));
  useScript(reduced, async (wait) => {
    for (const i of shuffled(CHAPTERS.length)) {
      set(i, 1);
      void wait(260).then(() => set(i, 2));
      await wait(45);
    }
  });
  // Counted from the cells, so the totals can never drift from the grid.
  const books = cells.filter((c) => c === 2).length;
  const chapters = cells.reduce((n, c, i) => (c ? n + CHAPTERS[i] : n), 0);
  return (
    <>
      <p className={label}>YOUR BIBLE · GENESIS TO REVELATION</p>
      <p className="font-display mt-2 mb-4 text-[2rem] min-[861px]:text-[2.4rem]">{books} of 66 books</p>
      <div className="grid grid-cols-11 gap-1">
        {cells.map((c, i) => (
          <i
            key={i}
            className={`aspect-[1.6] rounded-[4px] border transition-colors duration-250 ${
              c === 2
                ? "border-done bg-done"
                : c === 1
                  ? "border-sun-600 bg-sun-500"
                  : "border-line bg-surface-2"
            }`}
          />
        ))}
      </div>
      <p className="text-muted mt-5 font-mono text-sm font-medium">
        <b className="text-ink text-[1.6rem]">{chapters.toLocaleString("en")}</b> of 1,189 chapters read
      </p>
    </>
  );
}

export const SCENES = [PaperScene, TodayScene, ReflectScene, GroupScene, BibleScene];
