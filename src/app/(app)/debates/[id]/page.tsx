import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { cancelDebateAction, leaveDebateAction, withdrawRequestAction } from "@/app/(app)/debates/actions";
import {
  restartDebateAction,
  rollbackDebateAction,
  stopDebateAction,
  takeDownAction,
  takeDownDebateAction,
} from "@/app/(app)/moderation/debate-actions";
import { ActionButton } from "@/components/ActionButton";
import { BackLink } from "@/components/BackLink";
import { AnswerButtons } from "@/components/debates/AnswerButtons";
import { type AdminItem, DebateMenu } from "@/components/debates/DebateMenu";
import { DraftBox } from "@/components/debates/DraftBox";
import { AutoRefresh } from "@/components/debates/live";
import { PenaltyNote } from "@/components/debates/PenaltyNote";
import { RemovalVote } from "@/components/debates/RemovalVote";
import { Half, names, PointHalf, Round, Spread, Waiting } from "@/components/debates/Rounds";
import { Teams } from "@/components/debates/Teams";
import { TurnBar } from "@/components/debates/TurnBar";
import { Skeleton } from "@/components/ui";
import { debatesEnabled, getDebate, getPenalty, type Debate, type Point } from "@/lib/debate-queries";
import {
  CLOSING_TURN,
  otherSide,
  outcomeText,
  progressText,
  roundOf,
  SIDES,
  type Side,
  sideToMove,
} from "@/lib/debates";
import { formatShortDay, formatWhen } from "@/lib/format";
import { requireViewer } from "@/lib/queries";

export const metadata = { title: "Debate" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ missed?: string }> };

const CAPTAIN_ALONE_MS = 3 * 3_600_000;
const ORDINAL = ["", "first", "second", "third"];
const possessive = (name: string) => (name.endsWith("s") ? `${name}'` : `${name}'s`);

export default function DebatePage(props: Props) {
  return (
    <Suspense
      fallback={
        <div data-wide className="grid gap-6">
          <Skeleton className="h-5 w-60" />
          <Skeleton className="h-28 max-w-2xl" />
          <Skeleton className="h-96" />
        </div>
      }
    >
      <DebateView {...props} />
    </Suspense>
  );
}

function kindOf(d: Debate): string {
  if (d.is_hidden) return "Hidden debate, only for the people in it";
  return d.is_private ? "Invite-only debate" : "Public debate";
}

async function DebateView({ params, searchParams }: Props) {
  const viewer = await requireViewer();
  if (!(await debatesEnabled())) notFound();
  const found = await getDebate((await params).id);
  if (!found) notFound();
  const { debate: d, people, requests, points, draft, comments, vote, former } = found;
  const penalty = await getPenalty();
  const timeZone = viewer.profile.timezone;
  const canReport = !viewer.profile.is_demo;
  const canAct = canReport && !penalty;
  const nowDate = new Date();
  const now = nowDate.toISOString();
  // Only usernames, so a crafted link can't put words on the page.
  const missed = ((await searchParams).missed ?? "").split(",").filter((u) => /^[a-z0-9_]{1,40}$/.test(u));

  const running = d.phase === "running" || d.phase === "closing";
  const side = d.my_side;
  const mates = side ? people.filter((p) => p.side === side && p.user_id !== viewer.id) : [];
  const team = (s: Side) => people.filter((p) => p.side === s);
  const turn = d.turn_no ?? 0;
  const moving = d.phase === "running" ? sideToMove(turn) : null;
  const sentClosing = (s: Side) => points.some((p) => p.side === s && p.turn_no === CLOSING_TURN);
  const overdue = d.deadline !== null && Date.parse(d.deadline) <= nowDate.getTime();
  const myTurn =
    !!side &&
    !overdue &&
    (d.phase === "running" ? moving === side : d.phase === "closing" && !sentClosing(side));

  const mine = requests.find((r) => r.is_mine);
  const iAmOwner = d.owner_id === viewer.id;

  const status = [
    `${kindOf(d)}.`,
    d.phase === "closed"
      ? `Closed ${formatShortDay(d.closed_at!, timeZone)}.`
      : side
        ? `You ${d.my_role === "captain" ? "captain" : "are on"} the ${side}.`
        : `Started by ${d.owner_name ?? "a former user"}.`,
  ].join(" ");

  function turnTitle(): string {
    if (overdue) return "Time's up. Closing this turn now.";
    if (!myTurn) {
      return side && d.phase === "closing"
        ? "Your closing statement is in. Waiting for the other side."
        : progressText(d);
    }
    if (d.phase === "closing") return "Write your closing statement.";
    if (turn === 1) return "It's your team's turn. Make the first point.";
    const last = points.find((p) => p.turn_no === turn - 1);
    const round = ORDINAL[roundOf(turn - 1)];
    return last && !last.is_taken_down
      ? `It's your team's turn. Answer ${possessive(last.author_name.split(" ")[0])} ${round} point.`
      : "It's your team's turn.";
  }

  const draftBox = side && (
    <DraftBox
      // A new turn starts with an empty box.
      key={turn}
      debateId={d.id}
      turn={turn}
      label={d.phase === "closing" ? "Your team's closing statement" : "Your team's answer"}
      hint={
        d.phase === "closing"
          ? "Say something kind about the other side, and what you learned from them."
          : undefined
      }
      draft={draft}
      viewerId={viewer.id}
      teammates={mates.map((p) => p.display_name)}
      writtenBy={mates.find((p) => p.user_id === draft?.updated_by)?.display_name}
      canSendAlone={
        d.my_role === "captain" && Date.parse(d.deadline ?? now) - nowDate.getTime() <= CAPTAIN_ALONE_MS
      }
      timeZone={timeZone}
      now={now}
    />
  );
  const writing = (s: Side) => {
    const who = team(s);
    if (who.length === 0) return <Waiting title="Nobody is left on this team" />;
    return (
      <Waiting title={`${names(who)} ${who.length === 1 ? "is" : "are"} writing`}>
        {d.phase === "closing"
          ? "Both closing statements appear together once they're in."
          : `Their ${turn === 1 ? "point" : "answer"} will appear here by ${formatWhen(d.deadline!, timeZone)}.`}
      </Waiting>
    );
  };
  const emptyHalf = (s: Side) => {
    if (d.phase === "closed") return <Waiting title="No point was sent" />;
    if (moving === s) return myTurn ? draftBox : writing(s);
    return <Waiting title="Next">The {s} team answers after this.</Waiting>;
  };

  const isReader = canAct && !side && !d.i_left && !d.is_hidden;
  const lastRound = Math.min(3, roundOf(Math.min(turn, 6)));
  const rounds = Array.from({ length: points.length || running ? lastRound : 0 }, (_, i) => i + 1);
  const teams = (
    <Teams
      debate={d}
      people={people}
      former={former}
      requests={requests}
      viewerId={viewer.id}
      canAct={canAct}
      canReport={canReport}
    />
  );

  // A site admin's tools. With an empty side there's nobody to carry on, so only closing is left.
  const canRewind = d.i_can_moderate && running && d.affirmative_count > 0 && d.negative_count > 0;
  const pointTools = (p: Point): AdminItem[] => {
    if (!d.i_can_moderate) return [];
    const later = points.filter((x) => x.turn_no > p.turn_no).length;
    const after =
      d.phase === "closing"
        ? "It and everything after it are"
        : later === 0
          ? "It's"
          : `It and the ${later === 1 ? "point" : `${later} points`} after it are`;
    return [
      // Nobody but its own side can see a closing statement until the debate closes.
      ...(p.is_taken_down || (p.turn_no === CLOSING_TURN && d.phase !== "closed")
        ? []
        : [
            {
              label: "Take down this point",
              confirm: `Take down ${possessive(p.author_name)} point? Its place will say a moderator took it down, and it can't be brought back. The debate carries on.`,
              action: takeDownAction.bind(null, "point", p.id),
            },
          ]),
      ...(canRewind && p.turn_no !== CLOSING_TURN
        ? [
            {
              label: "Go back to this point",
              confirm: `Go back to the ${p.side}'s ${ORDINAL[roundOf(p.turn_no)]} point? ${after} taken down, and the ${p.side} gets a new ${d.turn_hours} hours.`,
              action: rollbackDebateAction.bind(null, p.id),
            },
          ]
        : []),
    ];
  };
  const debateTools: AdminItem[] = !d.i_can_moderate
    ? []
    : [
        ...(canRewind
          ? [
              {
                label: "Restart from round 1",
                confirm: `Restart this debate from round 1? Every point is taken down, and the affirmative gets a new ${d.turn_hours} hours.`,
                action: restartDebateAction.bind(null, d.id),
              },
            ]
          : []),
        ...(running
          ? [
              {
                label: "Close this debate",
                confirm: "Close this debate now? Nobody wins, and it can't be opened again.",
                action: stopDebateAction.bind(null, d.id),
              },
            ]
          : []),
        {
          label: "Take down this debate",
          confirm:
            "Take down this debate? It ends, and nobody can read it any more. It can't be brought back.",
          action: takeDownDebateAction.bind(null, d.id),
        },
      ];
  const pointMenu = (p: Point) => (
    <DebateMenu
      debateId={d.id}
      kind="point"
      target={p.id}
      name={p.author_name}
      canReport={canReport && !p.is_taken_down && p.author_id !== viewer.id}
      adminItems={pointTools(p)}
    />
  );

  const roundView = (round: number, folded?: boolean) => (
    <Round
      key={round}
      round={round}
      points={points}
      waiting={emptyHalf}
      comments={comments}
      viewerId={viewer.id}
      canComment={isReader && running}
      canDelete={canReport}
      canModerate={d.i_can_moderate}
      menu={pointMenu}
      folded={folded}
    />
  );

  return (
    <div data-wide className="@container">
      {d.phase !== "closed" && <AutoRefresh />}
      <BackLink href="/debates">Debates</BackLink>
      {missed.length > 0 && (
        <p
          role="status"
          className="bg-wash border-sun-300 dark:border-sun-500/30 my-4 rounded-xl border p-4 text-sm"
        >
          Your debate is posted, but we couldn&apos;t invite {missed.map((u) => `@${u}`).join(" or ")}. Check
          the username, or ask someone else below.
        </p>
      )}
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-muted text-sm">{status}</p>
        <span className="-mr-3">
          <DebateMenu
            debateId={d.id}
            kind="statement"
            name={d.owner_name ?? "A former user"}
            canReport={canReport && !iAmOwner}
            adminItems={debateTools}
          />
        </span>
      </div>
      {d.only_by_report && (
        <p className="bg-surface-2 my-4 rounded-xl p-4 text-[0.9375rem]">
          You can read this because someone in it reported it. It closes to you once the report is done.
        </p>
      )}
      {penalty && <PenaltyNote until={penalty.until} timeZone={timeZone} />}
      <h1 className="font-display mt-2.5 mb-3.5 max-w-[20ch] text-[clamp(2.125rem,7cqi,3.75rem)] leading-[1.04] text-balance wrap-anywhere">
        {d.statement}
      </h1>
      {d.background && (
        <p className="text-muted max-w-[64ch] wrap-anywhere whitespace-pre-wrap">{d.background}</p>
      )}
      {d.i_left && d.phase !== "closed" && (
        <p className="text-muted mt-4">
          {d.i_was_removed
            ? "Your team removed you from this debate. You can still read it, but you can't take part."
            : "You left this debate, so you can still read it but can't take part."}
        </p>
      )}

      {d.phase === "upcoming" && (
        <div className="bg-surface-2 mt-6 grid gap-3 rounded-2xl p-5">
          <p className="text-[1.0625rem] font-semibold">Starts {formatWhen(d.starts_at, timeZone)}</p>
          <p className="text-muted">
            The affirmative goes first. Each turn lasts up to {d.turn_hours} hours. If a side is still empty
            then, the debate closes.
          </p>
          {mine && mine.kind !== "join" && (
            <>
              <p className="wrap-anywhere">
                <b>
                  {d.owner_name ?? "The owner"}{" "}
                  {mine.kind === "call_out" && mine.as_captain ? "called you out" : "invited you"} to{" "}
                  {mine.as_captain ? "captain" : "join"} the {mine.side}.
                </b>
              </p>
              {canAct && <AnswerButtons requestId={mine.id} no="No thanks" primary />}
            </>
          )}
          {mine?.kind === "join" && (
            <div className="flex flex-wrap items-center gap-x-3">
              <p>
                <b>You&apos;ve asked to join the {mine.side}.</b> We&apos;ll tell you on Today when they
                answer.
              </p>
              <ActionButton
                variant="ghost"
                className="-ml-2 px-2!"
                action={withdrawRequestAction.bind(null, mine.id)}
              >
                Take it back
              </ActionButton>
            </div>
          )}
        </div>
      )}
      {d.phase === "closed" && (
        <div className="bg-surface-2 mt-6 rounded-2xl p-6">
          <h2 className="font-display text-[1.625rem] leading-tight">{outcomeText(d.outcome!)}</h2>
          {d.outcome === "completed" && (
            <p className="text-muted mt-1">Read both cases and weigh them for yourself.</p>
          )}
        </div>
      )}
      {vote && <RemovalVote vote={vote} canAct={canAct} />}
      {!myTurn && teams}

      {running && (
        <TurnBar
          title={turnTitle()}
          mine={myTurn}
          turnNo={turn}
          deadline={d.deadline!}
          turnHours={d.turn_hours}
          now={now}
        />
      )}

      {(d.phase === "closing" || points.some((p) => p.turn_no === CLOSING_TURN)) && (
        <section aria-label="Closing statements" className="pt-10">
          <h2 className="font-display mb-4.5 text-[2rem] leading-tight">Closing statements</h2>
          <Spread>
            {SIDES.map((s) => {
              const point = points.find((p) => p.side === s && p.turn_no === CLOSING_TURN);
              if (point) return <PointHalf key={s} point={point} menu={pointMenu(point)} />;
              return (
                <Half key={s} side={s} by={side === s && myTurn ? "Your team's draft" : undefined}>
                  {d.phase === "closed" ? (
                    <Waiting title="No closing statement was sent" />
                  ) : side === s && myTurn ? (
                    draftBox
                  ) : (
                    writing(s)
                  )}
                </Half>
              );
            })}
          </Spread>
        </section>
      )}

      {d.phase === "closed" && rounds.length > 0 && (
        <section aria-label="The debate" className="pt-10">
          <h2 className="font-display mb-4.5 text-[2rem] leading-tight">The debate</h2>
          {rounds.map((r) => roundView(r, r !== 1))}
        </section>
      )}
      {running && rounds.toReversed().map((r) => roundView(r))}

      {myTurn && <div className="pt-8">{teams}</div>}
      {d.phase === "closed" ? (
        canAct && (
          <p className="text-muted mt-6">
            Want to keep going?{" "}
            <Link href="/debates/new" className="text-accent font-semibold hover:underline">
              Start a new debate
            </Link>{" "}
            with your own statement.
          </p>
        )
      ) : d.phase === "upcoming" && iAmOwner ? (
        <ActionButton
          variant="danger"
          className="mt-4"
          confirm="Cancel this debate for everyone? It can't be brought back."
          action={cancelDebateAction.bind(null, d.id)}
        >
          Cancel this debate
        </ActionButton>
      ) : (
        side && (
          <ActionButton
            variant="ghost"
            className="mt-4 -ml-2 px-2!"
            confirm={
              running && mates.length === 0
                ? `You're the last one on the ${side} team. If you leave, the ${otherSide(side)} wins when your turn runs out. You can't come back. Leave anyway?`
                : running
                  ? "Leave this debate? You can't come back to it."
                  : d.is_private
                    ? "Leave this debate? You'd need a new invitation to come back."
                    : "Leave this debate? You can ask to come back until it starts."
            }
            action={leaveDebateAction.bind(null, d.id)}
          >
            Leave this debate
          </ActionButton>
        )
      )}
    </div>
  );
}
