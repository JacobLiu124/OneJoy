import { Clock } from "lucide-react";
import { Countdown, TurnProgress } from "@/components/debates/live";
import { cx } from "@/components/ui";
import { CLOSING_TURN, SIDE_LABEL, roundOf, sideToMove, turnName } from "@/lib/debates";

const TURNS = Array.from({ length: CLOSING_TURN }, (_, i) => i + 1);

/** Whose turn it is, how long they have, and the seven steps of the debate. */
export function TurnBar({
  title,
  mine,
  turnNo,
  deadline,
  turnHours,
  now,
}: {
  title: string;
  mine: boolean;
  turnNo: number;
  deadline: string;
  turnHours: number;
  now: string;
}) {
  return (
    <section
      aria-label="Whose turn it is"
      className={cx(
        "@container my-6 grid grid-cols-[minmax(0,1fr)] gap-3 rounded-2xl px-4.5 py-4",
        mine ? "bg-soft" : "bg-surface-2",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="text-[1.0625rem] font-semibold">{title}</p>
        <p className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
          <Clock size={17} aria-hidden />
          <span>
            <Countdown deadline={deadline} now={now} />
          </span>
        </p>
      </div>
      <ol className="grid grid-cols-[repeat(6,minmax(0,1fr))_minmax(0,1.5fr)] gap-1">
        {TURNS.map((n) => {
          const current = n === turnNo;
          const done = n < turnNo;
          const bar = (
            <span
              className={cx(
                "relative block h-2 overflow-hidden rounded-full",
                done ? "bg-sun-500 dark:bg-sun-500" : mine ? "bg-ink/15" : "bg-line",
                done && mine && "bg-sun-600",
              )}
            >
              {current && <TurnProgress deadline={deadline} turnHours={turnHours} now={now} />}
            </span>
          );
          const text =
            n === CLOSING_TURN ? "Closing" : `${SIDE_LABEL[sideToMove(n)].slice(0, 3)} ${roundOf(n)}`;
          const label = (
            <>
              {/* With large text on a small phone there's no room; the title above says whose turn it is. */}
              <span
                aria-hidden
                className="whitespace-nowrap @max-[18rem]:text-[0.625rem] @max-[12rem]:hidden"
              >
                {text}
              </span>
              <span className="sr-only">
                {turnName(n)}
                {done ? ", done" : current ? ", now" : ""}
              </span>
            </>
          );
          const look = cx(
            "grid min-w-0 gap-1.5 text-center text-xs",
            current ? "text-ink font-bold" : "text-muted",
          );
          return (
            <li key={n} aria-current={current ? "step" : undefined}>
              {done ? (
                <a href={`#turn-${n}`} className={cx(look, "hover:text-ink rounded-sm")}>
                  {bar}
                  <span>{label}</span>
                </a>
              ) : (
                <span className={look}>
                  {bar}
                  <span>{label}</span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
