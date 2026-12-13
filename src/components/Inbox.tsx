import { Megaphone, PenLine, UserRound } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AnswerButtons } from "@/components/debates/AnswerButtons";
import { Countdown } from "@/components/debates/live";
import { MarkAsRead, UpdateLink } from "@/components/InboxLive";
import { LinkButton } from "@/components/ui";
import type { Inbox as InboxData, Task, Update } from "@/lib/debate-queries";
import { updateText } from "@/lib/debates";
import { ago, formatWhen } from "@/lib/format";

/** What to pass to anything that marks the updates read. */
export const markingFor = (inbox: InboxData) => ({
  at: inbox.readAt,
  tasks: inbox.tasks.length,
  newUpdates: inbox.unread > inbox.tasks.length,
});

// The statement sits inside a longer sentence, so its own full stop goes.
const inSentence = (statement: string) => statement.replace(/\.$/, "");
// These can be about a debate this person can no longer open.
const NO_LINK = new Set(["debate_cancelled", "call_out_withdrawn"]);

/** Today's Inbox: what needs you first, soonest at the top, then what's happened. */
export function Inbox({
  inbox,
  timeZone,
  readOnly,
}: {
  inbox: InboxData;
  timeZone: string;
  readOnly: boolean;
}) {
  const { tasks, updates, readAt } = inbox;
  const marking = markingFor(inbox);
  return (
    <section
      id="inbox"
      aria-label="Inbox"
      tabIndex={-1}
      className="min-w-0 scroll-mt-20 outline-none lg:scroll-mt-8"
    >
      <h2 className="font-display text-[1.75rem] leading-tight">{tasks.length ? "Needs you" : "Inbox"}</h2>
      {tasks.length === 0 && <p className="text-muted mt-2">Nothing needs you right now.</p>}
      {tasks.length > 0 && (
        <ul>
          {tasks.map((t) => (
            <TaskItem
              key={t.request_id ?? t.debate_id}
              task={t}
              timeZone={timeZone}
              now={readAt}
              readOnly={readOnly}
            />
          ))}
        </ul>
      )}
      {updates.length > 0 && (
        <>
          <div className="mt-7 mb-1 flex min-h-11 items-center justify-between gap-4">
            <h3 className="font-display text-[1.375rem] leading-tight">Updates</h3>
            {marking.newUpdates && !readOnly && <MarkAsRead marking={marking} />}
          </div>
          <ul>
            {updates.map((u) => (
              <UpdateItem key={u.id} update={u} marking={marking} timeZone={timeZone} now={readAt} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function TaskItem({
  task: t,
  timeZone,
  now,
  readOnly,
}: {
  task: Task;
  timeZone: string;
  now: string;
  readOnly: boolean;
}) {
  const href = `/debates/${t.debate_id}`;
  const debate = (
    <Link href={href} className="decoration-sun-500 underline-offset-4 hover:underline">
      “{inSentence(t.statement)}”
    </Link>
  );
  const who = t.name ?? "A former user";
  const item: Record<
    Task["kind"],
    { icon: typeof PenLine; title: ReactNode; note: ReactNode; act: ReactNode }
  > = {
    your_turn: {
      icon: PenLine,
      title: <>It&apos;s your team&apos;s turn in {debate}</>,
      note: <Countdown deadline={t.due_at} now={now} />,
      act: <LinkButton href={href}>Write your answer</LinkButton>,
    },
    approve_draft: {
      icon: PenLine,
      title: <>Your team&apos;s draft is ready for you to approve in {debate}</>,
      note: <Countdown deadline={t.due_at} now={now} />,
      act: <LinkButton href={href}>Read and approve</LinkButton>,
    },
    invited: {
      icon: Megaphone,
      title: (
        <>
          {who} {t.as_captain ? "called you out to captain" : "invited you to join"} the {t.side} in {debate}
        </>
      ),
      note: `Starts ${formatWhen(t.due_at, timeZone)}`,
      act: t.request_id && <AnswerButtons requestId={t.request_id} no="No thanks" />,
    },
    join_request: {
      icon: UserRound,
      title: (
        <>
          {who} wants to join the {t.side} in {debate}
        </>
      ),
      note: t.reason && `“${t.reason}”`,
      act: t.request_id && <AnswerButtons requestId={t.request_id} no="Decline" />,
    },
  };
  const { icon: Icon, title, note, act } = item[t.kind];
  return (
    <li className="border-line grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-1 border-b py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
      <span className="bg-soft grid size-9 place-items-center rounded-full">
        <Icon size={16} aria-hidden />
      </span>
      <div className="min-w-0 wrap-anywhere">
        <p className="font-semibold">{title}</p>
        {note && <p className="text-muted text-sm tabular-nums">{note}</p>}
      </div>
      {!readOnly && <div className="col-start-2 mt-1.5 sm:col-start-3 sm:mt-0 sm:max-w-72">{act}</div>}
    </li>
  );
}

function UpdateItem({
  update: u,
  marking,
  timeZone,
  now,
}: {
  update: Update;
  marking: ReturnType<typeof markingFor>;
  timeZone: string;
  now: string;
}) {
  const { before, after } = updateText(u.kind, u.data);
  const statement = u.statement ? inSentence(u.statement) : "a debate";
  return (
    <li className="flex items-baseline gap-2.5 py-2.5 text-[0.9375rem]">
      <span
        className={`size-2 shrink-0 -translate-y-px rounded-full ${u.read_at ? "" : "bg-sun-500 ring-sun-600 ring-1"}`}
      >
        {!u.read_at && <span className="sr-only">New</span>}
      </span>
      <p className="min-w-0 flex-1 wrap-anywhere">
        {u.kind === "notice" ? (
          u.message
        ) : (
          <>
            {before}
            {u.debate_id && !NO_LINK.has(u.kind) ? (
              <UpdateLink href={`/debates/${u.debate_id}`} marking={marking}>
                {statement}
              </UpdateLink>
            ) : (
              <b className="font-semibold">{statement}</b>
            )}
            {after}
          </>
        )}
      </p>
      <time dateTime={u.created_at} className="text-muted ml-auto text-sm whitespace-nowrap">
        {ago(u.created_at, timeZone, new Date(now))}
      </time>
    </li>
  );
}
