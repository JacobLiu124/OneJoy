"use client";

import { useActionState, useEffect, useRef } from "react";
import { createGeneralPostAction } from "@/app/(app)/actions";
import { Button, FormError, Input, Textarea } from "@/components/ui";

export function GeneralComposer({ groupId, readOnly }: { groupId: string; readOnly: boolean }) {
  const [state, action, pending] = useActionState(createGeneralPostAction, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);
  return (
    <form ref={formRef} action={action} className="space-y-3">
      <input type="hidden" name="groupId" value={groupId} />
      <Input name="title" maxLength={120} placeholder="Title (optional)" />
      <Textarea
        name="body"
        maxLength={1000}
        placeholder="Share a prayer request, question or thought…"
        required
      />
      <FormError message={state?.error} />
      <Button disabled={pending || readOnly} title={readOnly ? "Demo is read-only" : undefined}>
        {pending ? "Posting…" : "Post"}
      </Button>
    </form>
  );
}
