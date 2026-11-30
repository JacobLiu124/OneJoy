import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { bookTab } from "@/lib/books";
import type { ShelfBook } from "@/lib/shelf";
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

/** Mon–Sun as highlighter ticks in the margin, then a line on what's left this week. */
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
    <section>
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

function Flame({ lit }: { lit: boolean }) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden
      // Remounts when today's check-in lands, so the flare plays once.
      key={lit ? "lit" : "waiting"}
      className={`h-14 w-12 shrink-0 overflow-visible transition-[filter] duration-700 ${
        lit
          ? "flame-flare drop-shadow-[0_0_12px_rgba(255,150,0,0.8)]"
          : "drop-shadow-[0_0_6px_rgba(255,150,0,0.4)]"
      }`}
    >
      <defs>
        <linearGradient id="flame-outer" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ff6a00" />
          <stop offset=".55" stopColor="#ffa400" />
          <stop offset="1" stopColor="#fbe106" />
        </linearGradient>
        <linearGradient id="flame-inner" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#fff6a8" />
          <stop offset="1" stopColor="#fbe106" />
        </linearGradient>
      </defs>
      <path
        className="flame-outer"
        fill="url(#flame-outer)"
        d="M32 2c3 9 15 17 15 34a15 15 0 0 1-30 0c0-9 5-14 7-18 1 6 3 9 6 10-2-10 0-18 2-26z"
      />
      <path
        className="flame-inner"
        fill="url(#flame-inner)"
        d="M32 30c3 5 8 9 8 16a8 8 0 0 1-16 0c0-5 3-8 4-11 1 3 3 4 4 4-1-4-1-6 0-9z"
      />
    </svg>
  );
}

const plural = (n: number, one: string) => `${one}${n === 1 ? "" : "s"}`;

/** Each number in its own labelled box; the current streak gets the flame. */
export function StreakStats({ streak, readToday }: { streak: Streak; readToday: boolean }) {
  const box = "border-line bg-surface grid min-w-0 gap-1.5 rounded-xl border px-3.5 py-3";
  const num = "font-display text-ink text-[34px] leading-none";
  const unit = "text-muted font-mono text-xs";
  const name = "text-muted font-mono text-[10px] font-semibold tracking-wider uppercase";
  const hasStreak = streak.current > 0;
  return (
    <div className="mt-5 grid grid-cols-2 gap-2.5">
      <div
        className={`${box} col-span-2 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3.5 ${
          hasStreak ? "from-wash border-sun-300 bg-linear-to-r to-transparent" : ""
        }`}
      >
        {hasStreak || readToday ? <Flame lit={readToday} /> : <span aria-hidden className="h-14 w-12" />}
        <div className="grid gap-1.5">
          <div className="flex items-baseline gap-1.5">
            <b className={`${num} text-[44px] font-normal`}>{streak.current}</b>
            <span className={unit}>{plural(streak.current, "week")}</span>
          </div>
          <span className={name}>Current streak</span>
        </div>
      </div>
      <div className={box}>
        <div className="flex items-baseline gap-1.5">
          <b className={`${num} font-normal`}>{streak.best}</b>
          <span className={unit}>{plural(streak.best, "week")}</span>
        </div>
        <span className={name}>Best streak</span>
      </div>
      <div className={box}>
        <div className="flex items-baseline gap-1.5">
          <b className={`${num} font-normal`}>{streak.thisWeekGoal}</b>
          <span className={unit}>{plural(streak.thisWeekGoal, "day")}</span>
        </div>
        <span className={name}>Weekly goal</span>
      </div>
    </div>
  );
}

type Friend = { user_id: string; username: string; display_name: string };

export function FriendsToday({ friends, inAnyGroup }: { friends: Friend[]; inAnyGroup: boolean }) {
  return (
    <section>
      <h2 className={label}>Read today in your groups</h2>
      {!inAnyGroup ? (
        <p className="text-muted text-sm">
          <Link href="/groups" className="text-accent font-semibold underline-offset-4 hover:underline">
            Join a group
          </Link>{" "}
          to see when friends read.
        </p>
      ) : friends.length === 0 ? (
        <p className="text-muted text-sm">No one in your groups has read yet today.</p>
      ) : (
        <ul className="grid gap-2.5">
          {friends.slice(0, 6).map((f) => (
            <li key={f.user_id} className="flex min-w-0 items-center gap-2.5 text-sm">
              <span className="ring-sun-500 ring-offset-surface-2 rounded-full ring-2 ring-offset-2">
                <Avatar name={f.display_name} seed={f.username} size={28} />
              </span>
              <span className="truncate">{f.display_name}</span>
            </li>
          ))}
          {friends.length > 6 && <li className="text-muted text-sm">and {friends.length - 6} more</li>}
        </ul>
      )}
    </section>
  );
}

/** A few books around the one in progress, as thumb-index tabs: green finished, yellow now, grey later. */
export function ShelfPeek({
  books,
  current,
  empty,
}: {
  books: ShelfBook[];
  current: string | null;
  empty: boolean;
}) {
  if (books.length === 0) return null;
  if (empty) {
    return (
      <section>
        <h2 className={label}>Your shelf</h2>
        <p className="text-muted text-sm">
          Mark the chapters you&apos;ve read on your{" "}
          <Link href="/profile" className="text-accent underline-offset-4 hover:underline">
            profile
          </Link>{" "}
          to fill your shelf.
        </p>
      </section>
    );
  }
  return (
    <section>
      <h2 className={label}>Your shelf</h2>
      <ul className="grid gap-1">
        {books.map((b) => {
          const now = b.book === current;
          const tab =
            b.status === "done"
              ? "bg-done text-done-ink"
              : now
                ? "bg-sun-500 text-mark-ink"
                : "bg-line text-muted";
          const bar = b.status === "done" ? "bg-done" : "bg-sun-500";
          return (
            <li
              key={b.book}
              className={`grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-2.5 rounded-lg py-1.5 pr-2.5 text-sm ${now ? "bg-wash" : ""}`}
            >
              <span className={`rounded-l-md py-1.5 pl-2 font-mono text-[10px] font-semibold ${tab}`}>
                {bookTab(b.book)}
              </span>
              <span className="min-w-0">
                <span className="block truncate">{b.book}</span>
                <span className="bg-line mt-1 block h-1 overflow-hidden rounded-full">
                  <span
                    className={`block h-full rounded-full ${bar}`}
                    style={{ width: `${(b.read / b.chapters) * 100}%` }}
                  />
                </span>
              </span>
              <span className="text-muted font-mono text-[11px] tabular-nums">
                {b.read}/{b.chapters}
              </span>
            </li>
          );
        })}
      </ul>
      <Link
        href="/profile"
        className="text-accent mt-3 inline-block text-sm underline-offset-4 hover:underline"
      >
        See your whole shelf
      </Link>
    </section>
  );
}
