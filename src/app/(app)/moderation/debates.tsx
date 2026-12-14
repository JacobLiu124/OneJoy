import Link from "next/link";
import type { ReactNode } from "react";
import { ActionButton } from "@/components/ActionButton";
import { PointText } from "@/components/debates/PointText";
import { Badge, Card } from "@/components/ui";
import type { DebateModeration, DebateReport } from "@/lib/debate-queries";
import { turnName } from "@/lib/debates";
import { formatShortDay, formatTime } from "@/lib/format";
import {
  deleteReportedAction,
  liftPenaltyAction,
  penaliseAction,
  resolveDebateReportAction,
  takeDownAction,
} from "./debate-actions";

const REASONS: Record<string, string> = {
  spam: "Spam",
  harassment: "Harassment",
  inappropriate: "Inappropriate",
  other: "Other",
};
const STATE: Record<string, string> = {
  down: "Taken down",
  gone: "Already deleted",
  locked: "It can be taken down once the debate closes.",
};
const THING: Record<string, string> = { statement: "debate", point: "point", comment: "comment" };
const LINK = "text-accent text-sm font-medium hover:underline";

/** What site admins look after in debates: removals, reports, and who is on probation or banned. */
export function DebateModerationSections({
  data: { reports, penalties, aboutMe, emails },
  viewerId,
  timeZone,
}: {
  data: DebateModeration;
  viewerId: string;
  timeZone: string;
}) {
  // Reports about the same thing share a card: dealing with one deals with them all.
  const things = new Map<string, DebateReport[]>();
  for (const r of reports) {
    const same = `${r.debate_id}:${r.kind}:${r.thing_id}`;
    things.set(same, [...(things.get(same) ?? []), r]);
  }
  const cards = [...things.values()];
  const removals = cards.filter(([r]) => r.kind === "removal");
  const others = cards.filter(([r]) => r.kind !== "removal");

  const penaltyOf = (r: DebateReport) => penalties.find((p) => p.user_id === r.target_user_id);
  const penaltyButtons = (r: DebateReport) => {
    const now = penaltyOf(r);
    if (!r.target_user_id || now?.is_ban) return null;
    const leaves = "They'll leave every debate they're in, and can only read";
    return (
      <>
        {!(now && now.given_at >= r.created_at) && (
          <ActionButton
            action={penaliseAction.bind(null, r.id, "probation")}
            confirm={`Put @${r.target_username} on probation for 30 days? ${leaves} until it ends.`}
          >
            30 days&apos; probation
          </ActionButton>
        )}
        <ActionButton
          variant="danger"
          action={penaliseAction.bind(null, r.id, "ban")}
          confirm={`Ban @${r.target_username} from debates? ${leaves} until you lift it.`}
        >
          Ban from debates
        </ActionButton>
      </>
    );
  };
  const penaltyLine = (r: DebateReport) => {
    const now = penaltyOf(r);
    return (
      now && (
        <p className="text-muted text-sm">
          @{r.target_username} is{" "}
          {now.is_ban ? "banned from debates" : `on probation until ${formatShortDay(now.until!, timeZone)}`}.
        </p>
      )
    );
  };
  const open = (r: DebateReport) =>
    r.can_open && (
      <Link href={`/debates/${r.debate_id}`} className={LINK}>
        Open the debate
      </Link>
    );
  const about = (r: DebateReport) =>
    r.statement ? <span className="font-semibold">{r.statement}</span> : "a debate that's been deleted";

  return (
    <>
      {!emails.is_set_up ? (
        <p className="bg-surface-2 rounded-xl p-4">Reminder emails for debates aren&apos;t set up yet.</p>
      ) : (
        emails.unsent > 0 && (
          <p className="bg-surface-2 rounded-xl p-4">
            <b>
              {emails.unsent} reminder {emails.unsent === 1 ? "email" : "emails"} couldn&apos;t be sent in the
              last day.
            </b>{" "}
            <span>Check that the Gmail app password still works.</span>
          </p>
        )
      )}
      {aboutMe > 0 && (
        <p className="bg-surface-2 rounded-xl p-4">
          {aboutMe === 1 ? "1 report is" : `${aboutMe} reports are`} about you. Another site admin has to look
          at {aboutMe === 1 ? "it" : "them"}.
        </p>
      )}

      {removals.length > 0 && (
        <Section title={`Removed by their team (${removals.length})`}>
          {removals.map(([r]) => (
            <ReportCard key={r.id}>
              <p className="wrap-anywhere">
                <b>@{r.target_username}</b> was removed from a team in {about(r)}
              </p>
              <p className="text-muted text-sm wrap-anywhere">
                @{r.reporter_username}&apos;s reason: {r.snapshot}
              </p>
              {penaltyLine(r)}
              {open(r)}
              <div className="flex flex-wrap gap-2">
                {penaltyButtons(r)}
                <ActionButton
                  variant="ghost"
                  action={resolveDebateReportAction.bind(null, r.id, "dismissed")}
                >
                  No penalty
                </ActionButton>
              </div>
            </ReportCard>
          ))}
        </Section>
      )}

      {others.length > 0 && (
        <Section title={`Debate reports (${others.length})`}>
          {others.map((all) => {
            const r = all[0];
            const thing = THING[r.kind];
            const id = { statement: r.debate_id, point: r.point_id, comment: r.comment_id }[r.kind as string];
            const canDelete =
              (r.thing_state === "up" || r.thing_state === "down") &&
              (r.kind !== "statement" || r.phase === "closed");
            const notes = all.filter((x) => x.note);
            return (
              <ReportCard key={r.id}>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {[...new Set(all.map((x) => x.reason!))].map((reason) => (
                    <Badge key={reason} className="bg-danger/10 text-danger">
                      {REASONS[reason]}
                    </Badge>
                  ))}
                  <span className="text-muted">
                    {all.length > 1
                      ? `Reported by ${all.length} people`
                      : `Reported by @${r.reporter_username}`}
                    , {formatTime(r.created_at, timeZone)}
                  </span>
                </div>
                <p className="wrap-anywhere">
                  <b>@{r.target_username}</b>
                  {r.kind === "statement" ? " started " : thing ? `'s ${thing} in ` : " in "}
                  {about(r)}
                </p>
                {thing && (
                  <div className="bg-surface justify-self-stretch rounded-xl p-4">
                    <PointText text={r.snapshot} />
                  </div>
                )}
                {notes.map((x) => (
                  <p key={x.id} className="text-muted text-sm wrap-anywhere">
                    @{x.reporter_username}&apos;s note: {x.note}
                  </p>
                ))}
                {penaltyLine(r)}
                {open(r)}
                <div className="flex flex-wrap items-center gap-2">
                  {r.thing_state && STATE[r.thing_state] && (
                    <span className="text-muted text-sm">{STATE[r.thing_state]}</span>
                  )}
                  {id && r.thing_state === "up" && (
                    <ActionButton
                      variant="danger"
                      action={takeDownAction.bind(
                        null,
                        r.kind === "statement" ? "debate" : (r.kind as "point"),
                        id,
                      )}
                      confirm={
                        r.kind === "statement"
                          ? "Take down this whole debate? It closes, and nobody can read it any more. It can't be brought back."
                          : `Take down this ${thing}? Nobody will see it, and it can't be brought back.`
                      }
                    >
                      Take down
                    </ActionButton>
                  )}
                  {penaltyButtons(r)}
                  {id && canDelete && (
                    <ActionButton
                      variant="danger"
                      action={deleteReportedAction.bind(null, r.id)}
                      confirm={`Delete this ${thing} for good? Only this report keeps a copy, and the report is closed. If you want to give a penalty too, do that first.`}
                    >
                      Delete for good
                    </ActionButton>
                  )}
                  <ActionButton
                    variant="ghost"
                    action={resolveDebateReportAction.bind(null, r.id, "resolved")}
                  >
                    Done
                  </ActionButton>
                  <ActionButton
                    variant="ghost"
                    action={resolveDebateReportAction.bind(null, r.id, "dismissed")}
                  >
                    Nothing wrong
                  </ActionButton>
                </div>
              </ReportCard>
            );
          })}
        </Section>
      )}

      {penalties.length > 0 && (
        <Section title="On probation or banned">
          <ul className="divide-line border-line bg-surface divide-y rounded-2xl border">
            {penalties.map((p) => (
              <li key={p.user_id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0 wrap-anywhere">
                  <span className="block font-semibold">{p.display_name}</span>
                  <span className="text-muted text-sm">
                    @{p.username},{" "}
                    {p.is_ban
                      ? "banned from debates"
                      : `on probation until ${formatShortDay(p.until!, timeZone)}`}
                  </span>
                </span>
                {p.user_id !== viewerId && (
                  <ActionButton
                    action={liftPenaltyAction.bind(null, p.user_id)}
                    confirm={`Let @${p.username} take part in debates again?`}
                  >
                    Lift
                  </ActionButton>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

function ReportCard({ children }: { children: ReactNode }) {
  return (
    <article>
      <Card className="grid justify-items-start gap-3">{children}</Card>
    </article>
  );
}

const DID: Record<string, (who: ReactNode, debate: ReactNode) => ReactNode> = {
  restart: (_, debate) => <>restarted {debate} from round 1</>,
  rollback: (_, debate) => <>went back to an earlier point in {debate}</>,
  close: (_, debate) => <>closed {debate}</>,
  take_down: (who, debate) => (
    <>
      took down something by {who} in {debate}
    </>
  ),
  delete: (who) => <>deleted something by {who} for good</>,
  probation: (who) => <>put {who} on probation from debates for 30 days</>,
  ban: (who) => <>banned {who} from debates</>,
  lift: (who) => <>let {who} take part in debates again</>,
  no_penalty: (who, debate) => (
    <>
      gave {who} no penalty after their team removed them from {debate}
    </>
  ),
};

/** One line of "Recent actions", with the words that were taken away behind a click. */
export function DebateActionLine({
  action: a,
  removed,
  timeZone,
}: {
  action: DebateModeration["log"][number];
  removed: DebateModeration["removed"];
  timeZone: string;
}) {
  const words = removed.filter((r) => r.action_id === a.id);
  return (
    <>
      <span className="font-medium">@{a.actor_username}</span>{" "}
      {DID[a.action](
        <span className="font-medium">{a.target_username ? `@${a.target_username}` : "a former user"}</span>,
        a.statement ? <span className="font-medium">{a.statement}</span> : "a debate",
      )}
      <span className="text-muted">, {formatTime(a.created_at, timeZone)}</span>
      {words.length > 0 && (
        <details className="mt-1">
          <summary className={`${LINK} inline-flex min-h-8 cursor-pointer items-center`}>
            Show what was removed
          </summary>
          {words.map((w) => (
            <div key={w.id} className="bg-surface-2 mt-2 rounded-xl p-4">
              <p className="text-muted mb-1">
                {w.kind === "comment" ? "A comment on " : ""}
                {turnName(w.turn_no)}, {w.side}
              </p>
              <PointText text={w.body} />
            </div>
          ))}
        </details>
      )}
    </>
  );
}
