import { Flag, Megaphone, PenLine, UserRound } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AnswerButtons } from "@/components/debates/AnswerButtons";
import { Countdown } from "@/components/debates/live";
import { BallotButtons } from "@/components/debates/RemovalVote";
import { InboxPopup } from "@/components/InboxLive";
import { LinkButton } from "@/components/ui";
import type { Inbox as InboxData, Task, Update } from "@/lib/debate-queries";
import { updateText } from "@/lib/debates";
import { ago, formatWhen } from "@/lib/format";

// The statement sits inside a longer sentence, so its own full stop goes.
const inSentence = (statement: string) => statement.replace(/\.$/, "");
// A soft line under everything that opens a debate, brighter when pointed at.
const LINK =
  "underline decoration-current/35 decoration-1 underline-offset-4 hover:decoration-sun-500 hover:decoration-2";
// These can be about a debate this person can no longer open.
const NO_LINK = new Set(["debate_cancelled", "call_out_withdrawn", "debate_taken_down"]);

/** Today's Inbox: the icon, and what its popup holds. Needs you is soonest first, updates newest first. */
export function Inbox({
  inbox,
  timeZone,
  readOnly,
}: {
  inbox: InboxData;
  timeZone: string;
  readOnly: boolean;
}) {
  const { tasks, updates, unread, readAt } = inbox;
  return (
    <InboxPopup
      at={readAt}
      tasks={tasks.length}
      news={unread - tasks.length}
      readOnly={readOnly}
      needsYou={
        tasks.length > 0 && (
          <ul>
            {tasks.map((t) => (
              <TaskItem
                key={`${t.kind}:${t.request_id ?? t.debate_id}`}
                task={t}
                timeZone={timeZone}
                now={readAt}
                readOnly={readOnly}
              />
            ))}
          </ul>
        )
      }
      updates={
        updates.length > 0 && (
          <ul>
            {updates.map((u) => (
              <UpdateItem key={u.id} update={u} timeZone={timeZone} now={readAt} />
            ))}
          </ul>
        )
      }
    />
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
    <Link href={href} className={LINK}>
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
    removal_vote: {
      icon: UserRound,
      title: (
        <>
          Your captain wants to remove {who} from your team in {debate}
        </>
      ),
      note: t.reason,
      act: t.request_id && <BallotButtons voteId={t.request_id} name={who} />,
    },
    review_reports: {
      icon: Flag,
      title: <>There&apos;s a report to look at in {debate}</>,
      note: null,
      act: <LinkButton href="/moderation">Look at it</LinkButton>,
    },
  };
  const { icon: Icon, title, note, act } = item[t.kind];
  return (
    <li className="border-line grid items-start gap-x-4 gap-y-1 border-b py-4 last:border-0 @[13rem]:grid-cols-[auto_minmax(0,1fr)]">
      <span className="bg-soft hidden size-9 place-items-center rounded-full @[13rem]:grid">
        <Icon size={16} aria-hidden />
      </span>
      <div className="min-w-0 wrap-anywhere">
        <p className="font-semibold">{title}</p>
        {note && <p className="text-muted text-sm tabular-nums">{note}</p>}
      </div>
      {!readOnly && <div className="mt-1.5 @[13rem]:col-start-2">{act}</div>}
    </li>
  );
}

function UpdateItem({ update: u, timeZone, now }: { update: Update; timeZone: string; now: string }) {
  const { before, after } = updateText(u.kind, u.data);
  const statement = u.statement ? inSentence(u.statement) : "a debate";
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2.5 py-2.5 text-[0.9375rem]">
      <span
        className={`size-2 shrink-0 -translate-y-px rounded-full ${u.read_at ? "" : "bg-sun-500 ring-sun-600 ring-1"}`}
      >
        {!u.read_at && <span className="sr-only">New</span>}
      </span>
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3">
        <p className="min-w-0 flex-1 basis-44 wrap-anywhere">
          {u.kind === "notice" ? (
            u.message
          ) : (
            <>
              {before}
              {u.debate_id && !NO_LINK.has(u.kind) ? (
                <Link href={`/debates/${u.debate_id}`} className={`${LINK} font-semibold`}>
                  {statement}
                </Link>
              ) : (
                <b className="font-semibold">{statement}</b>
              )}
              {after}
            </>
          )}
        </p>
        <time dateTime={u.created_at} className="text-muted text-sm whitespace-nowrap">
          {ago(u.created_at, timeZone, new Date(now))}
        </time>
      </div>
    </li>
  );
}
