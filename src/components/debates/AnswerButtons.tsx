"use client";

import { useState, useTransition } from "react";
import { answerRequestAction } from "@/app/(app)/debates/actions";
import { Button } from "@/components/ui";

/** Yes or no to a call-out, an invite or someone asking to join. */
export function AnswerButtons({
  requestId,
  no,
  primary = false,
}: {
  requestId: string;
  no: string;
  primary?: boolean;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();

  function answer(accept: boolean, dropCallOut = false) {
    start(async () => {
      const result = await answerRequestAction(requestId, accept, dropCallOut);
      if (!result.confirm) return setError(result.error);
      const sure = window.confirm(
        `${result.error} If you accept, we'll take back that invitation. Accept anyway?`,
      );
      if (sure) answer(true, true);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant={primary ? "primary" : "secondary"} disabled={pending} onClick={() => answer(true)}>
        Accept
      </Button>
      <Button variant="ghost" className="px-3" disabled={pending} onClick={() => answer(false)}>
        {no}
      </Button>
      {error && (
        <p role="alert" className="text-danger basis-full text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
