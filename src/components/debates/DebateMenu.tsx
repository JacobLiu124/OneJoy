"use client";

import { type FormEvent, useActionState, useEffect, useState, useTransition } from "react";
import { reportDebateAction, startVoteAction } from "@/app/(app)/debates/actions";
import { ReportDialog } from "@/components/ContentMenu";
import { Dialog } from "@/components/Dialog";
import { type MenuItem, MoreMenu } from "@/components/MoreMenu";
import { Button, Field, FormError, Textarea } from "@/components/ui";
import { LIMITS } from "@/lib/debates";

export type AdminItem = {
  label: string;
  confirm: string;
  action: () => Promise<{ error?: string } | undefined>;
};

type Target = {
  debateId: string;
  kind: "statement" | "point" | "comment" | "person";
  /** The point, comment or person. Nothing for the debate itself. */
  target?: string;
  /** Whose it is, or who they are. */
  name: string;
};

const THING = { statement: "debate", point: "point", comment: "comment" };

/** What someone can do about a debate, a point, a comment or a person in it. Nothing at all if that's nothing. */
export function DebateMenu({
  canReport,
  remove,
  adminItems = [],
  ...about
}: Target & {
  canReport: boolean;
  /** The captain may ask their team to remove this person; `alone` means there's nobody else to ask. */
  remove?: { alone: boolean };
  adminItems?: AdminItem[];
}) {
  const { kind, name } = about;
  const [mode, setMode] = useState<null | "report" | "remove">(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();

  const what = kind === "person" ? name : `this ${THING[kind]}`;
  const items: MenuItem[] = [];
  if (canReport) items.push({ label: `Report ${what}`, onClick: () => setMode("report") });
  if (remove)
    items.push({ label: `Remove ${name} from your team`, danger: true, onClick: () => setMode("remove") });
  for (const { label, confirm, action } of adminItems) {
    items.push({
      label,
      danger: true,
      onClick: () => {
        if (!window.confirm(confirm)) return;
        start(async () => setError((await action())?.error));
      },
    });
  }
  if (items.length === 0) return null;

  const close = () => setMode(null);
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-x-2">
      {error && (
        <span role="alert" className="text-danger text-xs">
          {error}
        </span>
      )}
      <MoreMenu
        label={`More about ${kind === "person" ? name : kind === "statement" ? what : `${name}'s ${THING[kind]}`}`}
        items={items}
        disabled={pending}
      />
      {mode === "report" && (
        <ReportDialog
          title={`Report ${what}`}
          action={reportDebateAction}
          hidden={{ debateId: about.debateId, kind, target: about.target ?? "" }}
          noteLabel={kind === "person" ? "What did they do?" : undefined}
          thanks="A moderator will take a look."
          onClose={close}
        />
      )}
      {mode === "remove" && remove && <RemoveDialog {...about} alone={remove.alone} onClose={close} />}
    </span>
  );
}

function RemoveDialog({
  debateId,
  target,
  name,
  alone,
  onClose,
}: Target & { alone: boolean; onClose: () => void }) {
  const [state, action, pending] = useActionState(startVoteAction, undefined);
  const [, start] = useTransition();
  useEffect(() => {
    if (state?.ok) onClose();
  }, [state, onClose]);
  // By hand, so a refused form keeps what was typed (React resets a form after its action).
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    start(() => action(data));
  }
  return (
    <Dialog open onClose={onClose} title={`Remove ${name} from your team`}>
      <form onSubmit={submit} className="space-y-3">
        <input type="hidden" name="debateId" value={debateId} />
        <input type="hidden" name="target" value={target} />
        <p className="text-muted">
          {alone
            ? `Remove ${name} now? There's nobody else on your team to ask. They can't come back.`
            : `The rest of your team votes, and more than half have to say yes. ${name} isn't told unless it passes. They can't come back.`}
        </p>
        <Field label="Why?" hint={`If they're removed, ${name} will see this, and so may the moderators.`}>
          <Textarea name="reason" required maxLength={LIMITS.reason} />
        </Field>
        <FormError message={state?.error} />
        <Button variant={alone ? "danger" : "primary"} disabled={pending}>
          {pending ? "Sending…" : alone ? `Remove ${name}` : "Start a vote"}
        </Button>
      </form>
    </Dialog>
  );
}
