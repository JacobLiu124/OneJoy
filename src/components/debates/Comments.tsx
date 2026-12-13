"use client";

import { MessageCircle } from "lucide-react";
import { type FormEvent, useActionState, useId, useState, useTransition } from "react";
import { addDebateCommentAction, deleteDebateCommentAction } from "@/app/(app)/debates/actions";
import { ActionButton } from "@/components/ActionButton";
import { AuthorName } from "@/components/Author";
import { Avatar } from "@/components/Avatar";
import { Button, FormError, Textarea } from "@/components/ui";
import type { DebateComment } from "@/lib/debate-queries";
import { LIMITS } from "@/lib/debates";
import { countWords } from "@/lib/words";

function CommentBox({ debateId, round }: { debateId: string; round: number }) {
  const id = useId();
  const [body, setBody] = useState("");
  const [state, action, pending] = useActionState(addDebateCommentAction, undefined);
  const [, start] = useTransition();
  const words = countWords(body);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    start(() => action(data));
  }
  return (
    <form onSubmit={submit} className="grid gap-2.5 py-2">
      <input type="hidden" name="debateId" value={debateId} />
      <label htmlFor={id} className="font-semibold">
        Your comment on round {round}
      </label>
      <Textarea
        id={id}
        name="body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="What stood out to you?"
        aria-describedby={`${id}-hint`}
      />
      <FormError message={state?.error} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span
          id={`${id}-hint`}
          className={`text-sm ${words > LIMITS.comment ? "text-danger font-semibold" : "text-muted"}`}
        >
          {words === 0
            ? `One comment each round, up to ${LIMITS.comment} words.`
            : `${words} of ${LIMITS.comment} words`}
        </span>
        <Button variant="secondary" disabled={pending}>
          {pending ? "Posting…" : "Post comment"}
        </Button>
      </div>
    </form>
  );
}

/** What readers said about a round, and a box for the one comment each reader gets while it's open. */
export function Comments({
  debateId,
  round,
  comments,
  viewerId,
  isOpen,
  canDelete,
}: {
  debateId: string;
  round: number;
  comments: DebateComment[];
  viewerId: string;
  /** Comments are open on this round, and this person is a reader. */
  isOpen: boolean;
  canDelete: boolean;
}) {
  const mine = comments.find((c) => c.author_id === viewerId);
  const shown = comments.filter((c) => !c.deleted);
  if (shown.length === 0 && !isOpen) return null;
  return (
    <details open={isOpen} className="border-line group mt-7 max-w-[68ch] border-t pt-2">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-[0.9375rem] font-semibold hover:underline [&::-webkit-details-marker]:hidden">
        <MessageCircle size={17} aria-hidden />
        {shown.length === 0
          ? "No comments from readers yet"
          : `${shown.length} ${shown.length === 1 ? "comment" : "comments"} from readers`}
      </summary>
      {isOpen && !mine && <CommentBox debateId={debateId} round={round} />}
      {isOpen && mine && (
        <p className="text-muted py-2 text-sm">
          You&apos;ve had your comment for this round.{" "}
          {round < 3 && "You can comment again once the next round opens."}
        </p>
      )}
      <ul>
        {shown.map((c) => (
          <li key={c.id} className="flex gap-3 py-3 text-[0.9375rem]">
            <Avatar name={c.author_name} seed={c.author_username} size={28} scales />
            <div className="min-w-0 flex-1">
              <AuthorName name={c.author_name} username={c.author_username} />
              <p className="wrap-anywhere whitespace-pre-wrap">{c.body}</p>
            </div>
            {canDelete && c.author_id === viewerId && (
              <ActionButton
                variant="ghost"
                className="px-2!"
                action={deleteDebateCommentAction.bind(null, c.id)}
              >
                Delete
              </ActionButton>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
