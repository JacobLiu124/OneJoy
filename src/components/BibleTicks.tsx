"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { type KeyboardEvent, type PointerEvent, useState } from "react";
import type { ShelfStatus } from "@/lib/shelf";

export type Tick = { book: string; chapters: number; read: number; status: ShelfStatus };

const TICK: Record<ShelfStatus, string> = {
  done: "bg-done",
  in_progress: "bg-line",
  unstarted: "bg-line",
};
const PILL: Record<ShelfStatus, string> = {
  done: "bg-done text-done-ink",
  in_progress: "bg-sun-500 text-mark-ink",
  unstarted: "bg-surface-2 text-muted shadow-[inset_0_0_0_1px_var(--line)]",
};
const SAY: Record<ShelfStatus, string> = {
  done: "done",
  in_progress: "in progress",
  unstarted: "not started",
};

/** How far a tick rises when the pointer is `d` ticks away: 1 under it, easing to 0 four ticks out. */
const lift = (d: number) => (d > 3 ? 0 : (Math.cos((d / 4) * Math.PI) + 1) / 2);

/**
 * Your Bible as 66 ticks, one per book: green when finished, filled with yellow as far as you've read,
 * grey when you haven't started. Hovering lifts the book under the pointer and its neighbours in a
 * wave, with the book's name and chapters read above it.
 */
export function BibleTicks({ old, new: nt }: { old: Tick[]; new: Tick[] }) {
  return (
    <section
      aria-labelledby="your-bible-stats"
      className="border-line bg-surface grid min-w-0 content-between gap-6 rounded-2xl border px-6 pt-5 pb-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div>
          <h2
            id="your-bible-stats"
            className="text-muted font-mono text-[0.6562rem] font-semibold tracking-widest uppercase"
          >
            Your Bible
          </h2>
          <ul
            className="text-muted mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[0.6875rem]"
            aria-label="Colour key"
          >
            <li className="flex items-center gap-1.5">
              <span aria-hidden className="bg-done size-2.5 rounded-sm" /> Done
            </li>
            <li className="flex items-center gap-1.5">
              <span aria-hidden className="bg-sun-500 size-2.5 rounded-sm" /> Reading
            </li>
            <li className="flex items-center gap-1.5">
              <span aria-hidden className="bg-line size-2.5 rounded-sm" /> Not started
            </li>
          </ul>
        </div>
        <Link
          href="/bible"
          className="text-accent inline-flex items-center gap-1 text-sm font-semibold underline-offset-4 hover:underline"
        >
          Open Your Bible <ArrowRight size={14} aria-hidden />
        </Link>
      </div>
      {/* Side by side, sized 39 to 27 like the testaments; stacked when there isn't room (large text). */}
      <div className="flex flex-wrap gap-4">
        <Row label="Old Testament" ticks={old} />
        <Row label="New Testament" ticks={nt} />
      </div>
    </section>
  );
}

function Row({ label, ticks }: { label: string; ticks: Tick[] }) {
  const [at, setAt] = useState<number | null>(null);
  const done = ticks.filter((t) => t.status === "done").length;

  // Which book the pointer is over, from the row's resting layout. Reading it from the lifted layout
  // would feed back into itself, because lifted ticks are wider.
  function track(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / box.width) * ticks.length);
    setAt(Math.min(ticks.length - 1, Math.max(0, i)));
  }
  function keys(e: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowRight: 1, ArrowLeft: -1, Home: -Infinity, End: Infinity }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    setAt((i) => Math.min(ticks.length - 1, Math.max(0, (i ?? 0) + step)));
  }

  const current = at === null ? null : ticks[at];
  return (
    <div className="min-w-0" style={{ flex: `${ticks.length} 1 14rem` }}>
      <div
        role="group"
        tabIndex={0}
        aria-label={`${label}: ${done} of ${ticks.length} books done. Use the arrow keys to go through the books.`}
        onPointerMove={track}
        onPointerLeave={() => setAt(null)}
        onFocus={() => setAt((i) => i ?? 0)}
        onBlur={() => setAt(null)}
        onKeyDown={keys}
        className="flex h-[5.75rem] touch-pan-y items-end gap-[2px] rounded-sm outline-offset-4"
      >
        {ticks.map((t, i) => {
          const l = at === null ? 0 : lift(Math.abs(i - at));
          const edge = i < 3 ? "left-0" : i > ticks.length - 4 ? "right-0" : "left-1/2 -translate-x-1/2";
          return (
            <span
              key={t.book}
              aria-hidden
              className="relative transition-[flex-grow,height] duration-150 ease-out motion-reduce:transition-none"
              style={{ flexGrow: 1 + l * 1.8, flexBasis: 0, height: `${3.5 + l * 1.875}rem` }}
            >
              <span className={`absolute inset-0 overflow-hidden rounded-[2px] ${TICK[t.status]}`}>
                {t.status === "in_progress" && (
                  <span
                    className="bg-sun-500 absolute inset-x-0 bottom-0"
                    style={{ height: `${Math.max(10, (t.read / t.chapters) * 100)}%` }}
                  />
                )}
              </span>
              {i === at && (
                <span
                  className={`bg-ink text-bg pointer-events-none absolute bottom-full z-10 mb-2 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-semibold whitespace-nowrap shadow-lg ${edge}`}
                >
                  {t.book}
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[0.6875rem] tabular-nums ${PILL[t.status]}`}
                  >
                    {t.read}/{t.chapters}
                  </span>
                </span>
              )}
            </span>
          );
        })}
      </div>
      <p className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="text-muted font-mono text-[0.625rem] font-semibold tracking-widest uppercase">
          {label}
        </span>
        <span className="text-sm font-semibold">
          {done} of {ticks.length} books
        </span>
      </p>
      <p className="sr-only" aria-live="polite">
        {current
          ? `${current.book}, ${SAY[current.status]}, ${current.read} of ${current.chapters} chapters read`
          : ""}
      </p>
    </div>
  );
}
