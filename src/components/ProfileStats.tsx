import { Flame } from "lucide-react";
import type { ReactNode } from "react";
import { BibleTicks } from "@/components/BibleTicks";
import { percentRead, type Shelf, type ShelfBook } from "@/lib/shelf";
import type { Streak } from "@/lib/streak";

const label =
  "text-muted font-mono text-[0.6562rem] font-semibold tracking-widest uppercase [overflow-wrap:anywhere]";
const unit = "text-muted font-mono text-xs";
// Inside a ring, text scales with the ring so it stays centred on small screens.
const ringUnit = "text-muted font-mono text-[8.5cqw] whitespace-nowrap";
const plural = (n: number, one: string) => `${one}${n === 1 ? "" : "s"}`;

/** A progress ring, `frac` of the way round from the top. */
function Ring({ frac, stroke, children }: { frac: number; stroke: string; children: ReactNode }) {
  const size = 148;
  const width = 12;
  const r = (size - width) / 2;
  const c = 2 * Math.PI * r;
  const f = Math.min(1, Math.max(0, frac));
  return (
    <div className="@container relative aspect-square w-full max-w-[9.25rem]">
      <svg viewBox={`0 0 ${size} ${size}`} className="size-full -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={width} className="stroke-line" />
        {f > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={width}
            strokeLinecap="round"
            strokeDasharray={`${c * f} ${c}`}
            className={stroke}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-[3cqw] text-center">
        {children}
      </div>
    </div>
  );
}

const tile = "border-line bg-surface min-w-0 rounded-2xl border px-5 pt-4 pb-5";

/**
 * Your stats on Profile, read-only: current streak and chapters read as rings, books done by testament,
 * and Your Bible as 66 ticks. Chapters are marked on the Your Bible page, never here.
 */
export function ProfileStats({
  streak,
  readThisWeek,
  shelf,
}: {
  streak: Streak;
  /** Days checked in this week (Monday to today). */
  readThisWeek: number;
  shelf: Shelf;
}) {
  const lit = streak.current > 0;
  const old = shelf.books.filter((b) => b.testament === "old");
  const nt = shelf.books.filter((b) => b.testament === "new");
  const doneIn = (books: ShelfBook[]) => books.filter((b) => b.status === "done").length;
  const n = (x: number) => x.toLocaleString("en-US");
  const tick = ({ book, chapters, read, status }: ShelfBook) => ({ book, chapters, read, status });

  return (
    <section aria-label="Your stats" className="grid gap-4 lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)]">
      {/* Two rings side by side, or one above the other when they'd be too small (large text). */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))] gap-4">
        <div className={`${tile} grid grid-cols-[minmax(0,1fr)] justify-items-center gap-3 text-center`}>
          <h2 className={`${label} justify-self-start`}>Current streak</h2>
          <Ring frac={readThisWeek / Math.max(1, streak.thisWeekGoal)} stroke="stroke-sun-500">
            <Flame
              aria-hidden
              strokeWidth={2}
              className={`size-[15cqw] ${lit ? "fill-orange-400 text-red-600 dark:text-red-400" : "text-muted"}`}
            />
            <b className="font-display text-ink text-[30cqw] leading-none font-normal">{streak.current}</b>
            <span className={ringUnit}>{plural(streak.current, "week")}</span>
          </Ring>
          <p className="text-muted text-[0.8125rem] leading-snug">
            {readThisWeek} of {streak.thisWeekGoal} {plural(streak.thisWeekGoal, "day")} read this week
          </p>
        </div>

        <div className={`${tile} grid grid-cols-[minmax(0,1fr)] justify-items-center gap-3 text-center`}>
          <h2 className={`${label} justify-self-start`}>Chapters read</h2>
          <Ring frac={shelf.chaptersRead / Math.max(1, shelf.totalChapters)} stroke="stroke-ink">
            <b className="font-display text-ink text-[26cqw] leading-none font-normal">
              {percentRead(shelf)}
            </b>
            <span className={ringUnit}>
              {n(shelf.chaptersRead)} of {n(shelf.totalChapters)}
            </span>
          </Ring>
          <p className="text-muted text-[0.8125rem] leading-snug">
            {n(shelf.totalChapters - shelf.chaptersRead)} chapters to go
          </p>
        </div>

        <div className={`${tile} col-span-full`}>
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div>
              <h2 className={label}>Books done</h2>
              <p className="mt-2 flex items-baseline gap-1.5">
                <b className="font-display text-ink text-[2.75rem] leading-none font-normal">
                  {shelf.booksDone}
                </b>
                <span className={unit}>of {shelf.books.length}</span>
              </p>
            </div>
            <dl className="grid min-w-0 flex-1 basis-40 gap-2 font-mono text-[0.6875rem]">
              {[
                ["Old Testament", "OT", doneIn(old), old.length],
                ["New Testament", "NT", doneIn(nt), nt.length],
              ].map(([name, short, done, of]) => (
                <div
                  key={short}
                  className="text-muted grid grid-cols-[2rem_minmax(0,1fr)_3rem] items-center gap-2.5"
                >
                  <dt>
                    <abbr title={String(name)} className="no-underline">
                      {short}
                    </abbr>
                  </dt>
                  <dd className="bg-line h-1.5 overflow-hidden rounded-full">
                    <span
                      className="bg-done block h-full rounded-full"
                      style={{ width: `${(Number(done) / Number(of)) * 100}%` }}
                    />
                  </dd>
                  <dd className="text-right tabular-nums">
                    {done}/{of}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      <BibleTicks old={old.map(tick)} new={nt.map(tick)} />
    </section>
  );
}
