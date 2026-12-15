import { Clock, Megaphone } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { SideTag } from "@/components/debates/SideTag";
import type { ListedDebate } from "@/lib/debate-queries";
import { SIDES, type Side, outcomeText, progressText, timeLeft } from "@/lib/debates";
import { formatWhen } from "@/lib/format";

function Team({ debate, side }: { debate: ListedDebate; side: Side }) {
  const people = debate.people.filter((p) => p.side === side);
  const upcoming = debate.phase === "upcoming";
  const open = upcoming ? debate.team_size - people.length : 0;
  let note = null;
  if (upcoming) note = open === 0 ? "Full" : `${open} ${open === 1 ? "seat" : "seats"} open`;
  else if (people.length === 0) note = "Nobody";
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-sm">
      <SideTag side={side} className="min-w-26" />
      <span className="flex gap-1">
        {people.map((p) => (
          <Avatar key={p.user_id} name={p.display_name} seed={p.username} size={28} scales />
        ))}
        {Array.from({ length: open }, (_, i) => (
          <span
            key={i}
            aria-hidden
            className="border-muted size-7 rounded-full border-[1.5px] border-dashed opacity-70"
          />
        ))}
      </span>
      <span className="sr-only">{people.map((p) => p.display_name).join(", ")}</span>
      {note && <span className="text-muted">{note}</span>}
    </div>
  );
}

// Like the yellow buttons: it rises onto a yellow edge under the pointer, and pressing pushes it back down.
const CARD = [
  "relative grid gap-x-12 gap-y-4 rounded-2xl border p-4 sm:p-5 @min-[47rem]:grid-cols-[minmax(0,1fr)_20rem]",
  "border-line bg-surface-2 transition-[translate,box-shadow,border-color,background-color] duration-200 ease-out",
  "hover:border-sun-600 hover:shadow-[0_3px_0_var(--y-600),0_16px_28px_-16px_rgb(20_33_61/0.4)] motion-safe:hover:-translate-y-1",
  "active:border-sun-600 active:bg-wash active:shadow-none active:duration-75 motion-safe:active:translate-y-0",
  "has-[a:focus-visible]:outline-accent has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2",
].join(" ");

/** One debate in a list: its statement, where it has got to, and who's on each side. All of it opens it. */
export function DebateCard({ debate, timeZone, now }: { debate: ListedDebate; timeZone: string; now: Date }) {
  const calledOut = debate.requests.filter((r) => r.kind === "call_out" && r.as_captain);
  return (
    <article className={CARD}>
      <div className="grid min-w-0 content-start gap-2.5">
        <h2 className="font-display text-[1.625rem] leading-tight text-balance wrap-anywhere">
          {/* The link covers the whole card, and a little below it so a risen card stays under the pointer. */}
          <Link
            href={`/debates/${debate.id}`}
            className="outline-none after:absolute after:-inset-px after:-bottom-1.5 after:rounded-2xl"
          >
            {debate.statement}
          </Link>
        </h2>
        {debate.phase === "upcoming" && (
          <p className="text-muted text-sm">
            Starts {formatWhen(debate.starts_at, timeZone)}. {debate.turn_hours}-hour turns.
          </p>
        )}
        {(debate.phase === "running" || debate.phase === "closing") && (
          <p className="text-muted text-sm">
            {progressText(debate)}{" "}
            <span className="text-ink inline-flex items-center gap-1 font-semibold whitespace-nowrap tabular-nums">
              <Clock size={14} aria-hidden />
              {timeLeft(debate.deadline!, now)}
            </span>
          </p>
        )}
        {debate.phase === "closed" && <p className="text-muted text-sm">{outcomeText(debate.outcome!)}</p>}
        {calledOut.map((r) => (
          <p key={r.id} className="flex items-start gap-2 text-sm">
            <Megaphone size={16} className="mt-0.5 shrink-0" aria-hidden />
            <span>
              {debate.owner_name} called out <b>{r.display_name}</b> to captain the {r.side}. No answer yet.
            </span>
          </p>
        ))}
      </div>
      <div className="grid content-start gap-2.5">
        {SIDES.map((side) => (
          <Team key={side} debate={debate} side={side} />
        ))}
      </div>
    </article>
  );
}
