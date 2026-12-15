"use client";

import { useActionState, useState, useTransition, type FormEvent } from "react";
import { inviteAction, requestToJoinAction } from "@/app/(app)/debates/actions";
import { Button, FormError, Input, Textarea } from "@/components/ui";
import { LIMITS, type Side } from "@/lib/debates";

// Both submit by hand, so a refused form keeps what was typed (React resets a form after its action).
function useHandSubmit(action: (form: FormData) => void) {
  const [, start] = useTransition();
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    start(() => action(data));
  };
}

/** Ask to join one side of a public debate, with a sentence on why. */
export function JoinForm({ debateId, side }: { debateId: string; side: Side }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(requestToJoinAction, undefined);
  const submit = useHandSubmit(action);
  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Ask to join the {side}
      </Button>
    );
  }
  return (
    <form onSubmit={submit} className="grid gap-2.5">
      <input type="hidden" name="debateId" value={debateId} />
      <input type="hidden" name="side" value={side} />
      <label className="grid gap-2 text-sm font-semibold">
        Why would you like to join?
        <Textarea name="reason" maxLength={LIMITS.reason} className="min-h-19 font-normal" autoFocus />
      </label>
      <p className="text-muted text-sm">A sentence is enough. Whoever runs this side reads it and decides.</p>
      <FormError message={state?.error} />
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending}>Ask to join</Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Not now
        </Button>
      </div>
    </form>
  );
}

/** Ask someone in by username: a public call-out for the other side's captain, an invite otherwise. */
export function InviteForm({
  debateId,
  side,
  isPrivate,
  canCaptain,
}: {
  debateId: string;
  side: Side;
  isPrivate: boolean;
  /** The other side still needs a captain, and this person may name one. */
  canCaptain: boolean;
}) {
  const [state, action, pending] = useActionState(inviteAction, undefined);
  const submit = useHandSubmit(action);
  return (
    <form onSubmit={submit}>
      <fieldset aria-label={`Invite someone to the ${side}`} className="grid gap-2.5">
        <input type="hidden" name="debateId" value={debateId} />
        <input type="hidden" name="side" value={side} />
        <div className="flex gap-2">
          <Input
            // A sent invitation clears the box for the next one.
            key={state?.ok ? "sent" : "new"}
            name="username"
            aria-label="Username"
            placeholder="@username"
            autoCapitalize="none"
            autoComplete="off"
            className="max-w-64"
          />
          <Button variant="secondary" disabled={pending} className="shrink-0">
            {canCaptain && !isPrivate ? "Call out" : "Invite"}
          </Button>
        </div>
        {canCaptain && (
          <label className="flex min-h-6 items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="asCaptain"
              value="1"
              defaultChecked
              className="accent-sun-500 size-4"
            />
            Ask them to captain this side
          </label>
        )}
        <FormError message={state?.error} />
      </fieldset>
    </form>
  );
}
