"use client";

import { useActionState, useEffect, useRef, useTransition, type FormEvent } from "react";
import { createGeneralPostAction } from "@/app/(app)/actions";
import { Button, FormError, Input, Textarea } from "@/components/ui";

export function GeneralComposer({ groupId, readOnly }: { groupId: string; readOnly: boolean }) {
  const [state, action, pending] = useActionState(createGeneralPostAction, undefined);
  const [, startSubmit] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);
  // Submitted by hand rather than through the form's action, so a refused post (a bad @ quote, say)
  // keeps what was typed: React resets a form after its action runs.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startSubmit(() => action(data));
  }
  return (
    <form ref={formRef} onSubmit={submit} className="space-y-3">
      <input type="hidden" name="groupId" value={groupId} />
      <Input name="title" maxLength={120} placeholder="Title (optional)" />
      <Textarea
        name="body"
        maxLength={1000}
        placeholder="Share a prayer request, question or thought…"
        aria-describedby="group-quote-hint"
        required
      />
      <p id="group-quote-hint" className="text-muted text-xs">
        Quote a passage with @, like @john3:16.
      </p>
      <FormError message={state?.error} items={state?.problems} />
      <Button disabled={pending || readOnly} title={readOnly ? "Demo is read-only" : undefined}>
        {pending ? "Posting…" : "Post"}
      </Button>
    </form>
  );
}
