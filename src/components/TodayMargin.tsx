import { Flame } from "lucide-react";
import Link from "next/link";
import { bookTab } from "@/lib/books";
import type { ShelfBook } from "@/lib/shelf";
import { type DayState, weekDays } from "@/lib/week";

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

const plural = (n: number, one: string) => `${one}${n === 1 ? "" : "s"}`;

/**
 * Mon–Sun as highlighter ticks, then the current streak, always on one line. The still flame is grey with
 * no streak, orange and red once there is one.
 */
export function Week({ read, todayIndex, streak }: { read: boolean[]; todayIndex: number; streak: number }) {
  const lit = streak > 0;
  return (
    <section
      aria-label="Your week"
      className="border-line bg-surface-2 @container rounded-2xl border p-4 sm:p-5"
    >
      <div className="flex items-start gap-3 @[24rem]:gap-5">
        <ol className="grid min-w-0 flex-1 grid-cols-7 gap-1 @[24rem]:gap-1.5" aria-label="This week">
          {weekDays(read, todayIndex).map((d, i) => (
            <li key={i} className="text-muted grid justify-items-center gap-1.5 font-mono text-[0.625rem]">
              <span aria-hidden className={`block h-8 w-full rounded-[3px_9px_4px_7px] ${TICK[d]}`} />
              <span aria-hidden>{DAY_LETTERS[i]}</span>
              <span className="sr-only">
                {DAY_NAMES[i]}: {SAY[d]}
              </span>
            </li>
          ))}
        </ol>
        <p data-testid="streak" className="flex h-8 shrink-0 items-center gap-1.5">
          <span className="sr-only">
            Current streak: {streak} {plural(streak, "week")}
          </span>
          <Flame
            aria-hidden
            size={22}
            strokeWidth={2}
            className={`shrink-0 ${
              lit ? "fill-orange-400 text-red-600 dark:fill-orange-400 dark:text-red-400" : "text-muted"
            }`}
          />
          <b aria-hidden className="font-display text-ink text-[1.75rem] leading-none font-normal">
            {streak}
          </b>
          {/* On a phone with large text, the boxes need this room more. */}
          <span aria-hidden className="text-muted hidden font-mono text-xs @[15rem]:inline">
            {plural(streak, "week")}
          </span>
        </p>
      </div>
    </section>
  );
}

/** Your Bible in the yellow sidebar: the books you're closest to finishing. */
export function RailShelf({
  reading,
}: {
  /** In-progress books, nearest to done first. */
  reading: ShelfBook[];
}) {
  const railLabel = "mb-2 font-mono text-[0.625rem] font-semibold tracking-widest uppercase opacity-70";
  const tab = "rounded-md py-1 pl-1.5 font-mono text-[0.625rem] font-semibold";
  const empty = reading.length === 0;
  return (
    <section className="grid gap-4 pr-5" aria-label="Your Bible">
      {empty ? (
        <div>
          <h2 className={railLabel}>Your Bible</h2>
          <p className="text-sm leading-snug">
            <Link href="/bible" className="underline underline-offset-4">
              Mark what you&apos;ve read
            </Link>{" "}
            to fill Your Bible.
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
                  className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-2 text-[0.8125rem]"
                >
                  <span className={`bg-tab text-ink ${tab}`}>{bookTab(b.book)}</span>
                  <span className="min-w-0">
                    <span className="flex justify-between gap-2">
                      <span className="truncate font-semibold">{b.book}</span>
                      <span className="font-mono text-[0.625rem] tabular-nums opacity-70">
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

      {!empty && (
        <Link href="/bible" className="text-xs underline underline-offset-4">
          Open Your Bible
        </Link>
      )}
    </section>
  );
}
