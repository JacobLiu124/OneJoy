import { castBallotAction, endVoteAction } from "@/app/(app)/debates/actions";
import { ActionButton } from "@/components/ActionButton";
import type { RemovalVote as Vote } from "@/lib/debate-queries";

export function BallotButtons({ voteId, name }: { voteId: string; name: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <ActionButton action={castBallotAction.bind(null, voteId, true)}>Yes, remove {name}</ActionButton>
      <ActionButton variant="ghost" className="px-3" action={castBallotAction.bind(null, voteId, false)}>
        No, keep {name}
      </ActionButton>
    </div>
  );
}

/** A team deciding whether to remove one of its own. The person it's about never sees this. */
export function RemovalVote({ vote: v, canAct }: { vote: Vote; canAct: boolean }) {
  return (
    <section
      aria-label="Your team's vote"
      className="bg-wash border-sun-300 dark:border-sun-500/30 my-6 grid gap-3 rounded-2xl border p-5"
    >
      <div className="wrap-anywhere">
        <p className="text-[1.0625rem] font-semibold">
          {v.i_started ? "You want" : `${v.started_name} wants`} to remove {v.target_name} from your team.
        </p>
        <p className="mt-1">Reason: {v.reason}</p>
        <p className="text-muted mt-1 text-sm">
          Only your team can see this, and {v.target_name} isn&apos;t told unless it passes.
        </p>
      </div>
      {v.i_started ? (
        <div className="flex flex-wrap items-center gap-x-3">
          <p className="tabular-nums">
            {v.yes_count} of {v.voters} have said yes.
          </p>
          {canAct && (
            <ActionButton variant="ghost" className="-ml-2 px-2!" action={endVoteAction.bind(null, v.id)}>
              Take it back
            </ActionButton>
          )}
        </div>
      ) : v.my_ballot !== null ? (
        <p>You said {v.my_ballot ? "yes" : "no"}. Waiting for the others.</p>
      ) : (
        canAct && <BallotButtons voteId={v.id} name={v.target_name} />
      )}
    </section>
  );
}
