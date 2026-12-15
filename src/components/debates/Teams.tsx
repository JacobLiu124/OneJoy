import { withdrawRequestAction } from "@/app/(app)/debates/actions";
import { ActionButton } from "@/components/ActionButton";
import { Avatar } from "@/components/Avatar";
import { AnswerButtons } from "@/components/debates/AnswerButtons";
import { DebateMenu } from "@/components/debates/DebateMenu";
import { SideTag } from "@/components/debates/SideTag";
import { InviteForm, JoinForm } from "@/components/debates/TeamForms";
import type { Debate, DebateRequest, FormerPerson, Person } from "@/lib/debate-queries";
import { SIDES, type Side } from "@/lib/debates";

type Props = {
  debate: Debate;
  people: Person[];
  /** Who has left or been removed. Only people who are or were in the debate get this. */
  former: FormerPerson[];
  requests: DebateRequest[];
  viewerId: string;
  canAct: boolean;
  /** Not the demo account. Someone on probation can still report. */
  canReport: boolean;
};

/** Who's on each side. Before the start, it's also where people are asked in and answered. */
export function Teams(props: Props) {
  return (
    <section
      aria-label="Teams"
      className="*:last:border-line my-6 grid gap-6 @min-[53.75rem]:grid-cols-2 @min-[53.75rem]:gap-0 @min-[53.75rem]:*:first:pr-9 @min-[53.75rem]:*:last:border-l @min-[53.75rem]:*:last:pl-9"
    >
      {SIDES.map((side) => (
        <Team key={side} side={side} {...props} />
      ))}
    </section>
  );
}

function Team({
  debate,
  people,
  former,
  requests,
  viewerId,
  canAct,
  canReport,
  side,
}: Props & { side: Side }) {
  const team = people.filter((p) => p.side === side);
  const gone = former.filter((p) => p.side === side && p.user_id !== viewerId);
  const upcoming = debate.phase === "upcoming";
  const open = debate.team_size - team.length;
  const asked = requests.filter((r) => r.side === side && r.kind !== "join");
  const wanting = requests.filter((r) => r.side === side && r.kind === "join" && r.i_answer_for_side);
  const isOwner = debate.owner_id === viewerId;
  const hasCaptain = team.some((p) => p.role === "captain");
  const iCaptain = debate.my_side === side && debate.my_role === "captain";
  const isIn = !!debate.my_side || debate.i_left || debate.i_can_moderate;
  const mayInvite = canAct && upcoming && (isOwner || iCaptain) && asked.length < open;
  const mayJoin =
    canAct &&
    upcoming &&
    !debate.is_private &&
    !debate.my_side &&
    !debate.i_left &&
    open > 0 &&
    !requests.some((r) => r.is_mine);
  return (
    <div className="grid min-w-0 content-start gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <SideTag side={side} />
        {upcoming && (
          <span className="text-muted text-sm">
            {open === 0
              ? "Full"
              : `${open} of ${debate.team_size} ${debate.team_size === 1 ? "seat" : "seats"} open`}
          </span>
        )}
      </div>
      {team.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-2 text-[0.90625rem]">
          {team.map((p) => (
            <li key={p.user_id} className="inline-flex min-w-0 items-center gap-2">
              <Avatar name={p.display_name} seed={p.username} size={28} scales />
              <span className="min-w-0 wrap-anywhere">
                <span>{p.display_name}</span>
                {p.role === "captain" && <span className="text-muted"> captain</span>}
              </span>
              {p.user_id !== viewerId && (
                <DebateMenu
                  debateId={debate.id}
                  kind="person"
                  target={p.user_id}
                  name={p.display_name}
                  canReport={canReport && isIn}
                  remove={
                    canAct && iCaptain && debate.phase !== "closed" ? { alone: team.length === 2 } : undefined
                  }
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {team.length === 0 && !upcoming && <p className="text-muted text-sm">Nobody is left on this side.</p>}

      {gone.length > 0 && (
        <ul
          aria-label={`No longer on the ${side}`}
          className="text-muted flex flex-wrap items-center gap-x-4 gap-y-2 text-sm"
        >
          {gone.map((p) => (
            <li key={p.user_id} className="inline-flex min-w-0 items-center gap-2">
              <span className="min-w-0 wrap-anywhere">{p.display_name} is no longer on this team</span>
              <DebateMenu
                debateId={debate.id}
                kind="person"
                target={p.user_id}
                name={p.display_name}
                canReport={canReport}
              />
            </li>
          ))}
        </ul>
      )}

      {asked.map((r) => (
        <div key={r.id} className="flex flex-wrap items-center gap-x-3 text-sm">
          <p className="min-w-0 wrap-anywhere">
            <b>{r.display_name}</b> was {r.kind === "call_out" && r.as_captain ? "called out" : "invited"}
            {r.as_captain && " to captain"}. No answer yet.
          </p>
          {canAct && upcoming && (isOwner || (iCaptain && !r.as_captain)) && (
            <ActionButton
              variant="ghost"
              className="-ml-2 px-2!"
              action={withdrawRequestAction.bind(null, r.id)}
            >
              Take it back
            </ActionButton>
          )}
        </div>
      ))}
      {debate.declined_count > 0 && side !== debate.owner_side && upcoming && (
        <p className="text-muted text-sm">
          {debate.owner_name ?? "The owner"} has turned down {debate.declined_count}{" "}
          {debate.declined_count === 1 ? "person" : "people"} for this side.
        </p>
      )}

      {upcoming &&
        wanting.map((r) => (
          <div key={r.id} className="bg-surface-2 grid gap-2.5 rounded-xl p-4">
            <p className="wrap-anywhere">
              <b>{r.display_name}</b> <span className="text-muted text-sm">@{r.username}</span> wants to join
            </p>
            <p className="text-muted text-[0.90625rem] wrap-anywhere">{r.reason}</p>
            {canAct && <AnswerButtons requestId={r.id} no="Decline" />}
          </div>
        ))}
      {mayJoin && <JoinForm debateId={debate.id} side={side} />}
      {mayInvite && (
        <InviteForm
          debateId={debate.id}
          side={side}
          isPrivate={debate.is_private}
          canCaptain={
            isOwner && side !== debate.owner_side && !hasCaptain && !asked.some((r) => r.as_captain)
          }
        />
      )}
    </div>
  );
}
