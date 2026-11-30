import { Flame } from "lucide-react";
import Link from "next/link";
import { bookTab } from "@/lib/books";
import type { ShelfBook } from "@/lib/shelf";
import { DOERS_OF_THE_WORD } from "@/lib/scripture";
import type { Streak } from "@/lib/streak";
import { type DayState, weekDays, weekSummary } from "@/lib/week";

const label = "text-muted mb-3 font-mono text-[11px] font-semibold tracking-widest uppercase";

const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const TICK: Record<DayState, string> = {
  read: "bg-linear-to-r from-sun-300 to-sun-500",
  missed:
    "shadow-[inset_0_0_0_1px_var(--line)] bg-[repeating-linear-gradient(135deg,transparent_0_4px,var(--line)_4px_6px)]",
  today: "shadow-[inset_0_0_0_2px_var(--ink)]",
  upcoming: "bg-line",
};
const SAY: Record<DayState, string> = {
  read: "read",
  missed: "missed",
  today: "today, not read yet",
  upcoming: "still to come",
};

/** Mon–Sun as highlighter ticks, then a line on what's left this week. */
export function WeekTicks({
  read,
  todayIndex,
  streak,
}: {
  read: boolean[];
  todayIndex: number;
  streak: Streak;
}) {
  const days = weekDays(read, todayIndex);
  return (
    <section className="min-w-0">
      <h2 className={label}>This week</h2>
      <ol className="grid grid-cols-7 gap-1.5" aria-label="This week">
        {days.map((d, i) => (
          <li key={i} className="text-muted grid justify-items-center gap-1.5 font-mono text-[10px]">
            <span aria-hidden className={`block h-7 w-full rounded-[3px_9px_4px_7px] ${TICK[d]}`} />
            <span aria-hidden>{DAY_LETTERS[i]}</span>
            <span className="sr-only">
              {DAY_NAMES[i]}: {SAY[d]}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm">{weekSummary(read, todayIndex, streak.thisWeekGoal, streak.current)}</p>
    </section>
  );
}

const plural = (n: number, one: string) => `${one}${n === 1 ? "" : "s"}`;

/**
 * Each number in its own labelled box. The current streak has a still flame: grey with no streak,
 * orange and red once you have one.
 */
export function StreakStats({ streak }: { streak: Streak }) {
  const box = "border-line bg-surface grid min-w-0 gap-1.5 rounded-xl border px-3.5 py-3";
  const num = "font-display text-ink text-[34px] leading-none font-normal";
  const unit = "text-muted font-mono text-xs";
  const name = "text-muted font-mono text-[10px] font-semibold tracking-wider uppercase";
  const lit = streak.current > 0;
  return (
    <div className="grid grid-cols-3 gap-2.5">
      <div className={`${box} ${lit ? "border-orange-300 dark:border-orange-400/40" : ""}`}>
        <div className="flex items-baseline gap-1.5">
          <Flame
            aria-hidden
            size={24}
            strokeWidth={2}
            className={`shrink-0 self-center ${
              lit ? "fill-orange-400 text-red-600 dark:fill-orange-400 dark:text-red-400" : "text-muted"
            }`}
          />
          <b className={num}>{streak.current}</b>
          <span className={unit}>{plural(streak.current, "week")}</span>
        </div>
        <span className={name}>Current streak</span>
      </div>
      <div className={box}>
        <div className="flex items-baseline gap-1.5">
          <b className={num}>{streak.best}</b>
          <span className={unit}>{plural(streak.best, "week")}</span>
        </div>
        <span className={name}>Best streak</span>
      </div>
      <div className={box}>
        <div className="flex items-baseline gap-1.5">
          <b className={num}>{streak.thisWeekGoal}</b>
          <span className={unit}>{plural(streak.thisWeekGoal, "day")}</span>
        </div>
        <span className={name}>Weekly goal</span>
      </div>
    </div>
  );
}

/**
 * Your shelf in the yellow sidebar: the books you're closest to finishing, then the ones you've
 * finished, with James 1:22 as a nudge to read them again.
 */
export function RailShelf({
  reading,
  finished,
}: {
  /** In-progress books, nearest to done first. */
  reading: ShelfBook[];
  /** Finished books, in canon order. */
  finished: ShelfBook[];
}) {
  const railLabel = "mb-2 font-mono text-[10px] font-semibold tracking-widest uppercase opacity-70";
  const tab = "rounded-md py-1 pl-1.5 font-mono text-[10px] font-semibold";
  const empty = reading.length === 0 && finished.length === 0;
  return (
    <section className="grid gap-4 pr-5" aria-label="Your shelf">
      {empty ? (
        <div>
          <h2 className={railLabel}>Your shelf</h2>
          <p className="text-sm leading-snug">
            <Link href="/profile" className="underline underline-offset-4">
              Mark what you&apos;ve read
            </Link>{" "}
            to fill your shelf.
          </p>
        </div>
      ) : null}

      {reading.length > 0 && (
        <div>
          <h2 className={railLabel}>Closest to finishing</h2>
          <ul className="grid gap-1.5">
            {reading.map((b) => {
              const pct = Math.round((b.read / b.chapters) * 100);
              return (
                <li
                  key={b.book}
                  className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-2 text-[13px]"
                >
                  <span className={`bg-tab text-ink ${tab}`}>{bookTab(b.book)}</span>
                  <span className="min-w-0">
                    <span className="flex justify-between gap-2">
                      <span className="truncate font-semibold">{b.book}</span>
                      <span className="font-mono text-[10px] tabular-nums opacity-70">
                        {b.read}/{b.chapters}
                      </span>
                    </span>
                    <span
                      className="mt-1 block h-1 overflow-hidden rounded-full bg-black/10 dark:bg-white/10"
                      role="img"
                      aria-label={`${pct}% read`}
                    >
                      <span
                        className="bg-ink dark:bg-sun-500 block h-full rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {finished.length > 0 && (
        <div>
          <h2 className={railLabel}>Read again</h2>
          <ul className="flex flex-wrap gap-1" aria-label="Books you've finished">
            {finished.slice(0, 8).map((b) => (
              <li key={b.book}>
                <span className={`bg-done text-done-ink inline-block px-1.5 ${tab}`} title={b.book}>
                  {bookTab(b.book)}
                </span>
                <span className="sr-only">{b.book}</span>
              </li>
            ))}
            {finished.length > 8 && (
              <li className="self-center text-[11px] opacity-70">+{finished.length - 8}</li>
            )}
          </ul>
          <figure className="mt-2.5">
            <blockquote className="text-[13px] leading-snug italic">
              &ldquo;{DOERS_OF_THE_WORD.verses[0].text}&rdquo;
            </blockquote>
            <figcaption className="mt-1 font-mono text-[10px] opacity-70">
              {DOERS_OF_THE_WORD.short} · {DOERS_OF_THE_WORD.translation}
            </figcaption>
          </figure>
        </div>
      )}

      {!empty && (
        <Link href="/profile" className="text-xs underline underline-offset-4">
          See your whole shelf
        </Link>
      )}
    </section>
  );
}
