"use client";

import { ChevronDown, MessageCircle } from "lucide-react";
import { type FormEvent, useActionState, useEffect, useId, useState, useTransition } from "react";
import { takeDownAction } from "@/app/(app)/moderation/debate-actions";
import { addDebateCommentAction, deleteDebateCommentAction } from "@/app/(app)/debates/actions";
import { ActionButton } from "@/components/ActionButton";
import { AuthorName } from "@/components/Author";
import { Avatar } from "@/components/Avatar";
import { DebateMenu } from "@/components/debates/DebateMenu";
import { Button, FormError, Textarea } from "@/components/ui";
import type { ActionResult } from "@/lib/actions";
import type { DebateComment, Point } from "@/lib/debate-queries";
import { LIMITS } from "@/lib/debates";
import { keepUnsent, readUnsent } from "@/lib/unsent";
import { countWords } from "@/lib/words";

/** Posts a comment. With no connection the words stay in the box. */
async function post(before: ActionResult, data: FormData): Promise<ActionResult> {
  try {
    return await addDebateCommentAction(before, data);
  } catch {
    return { error: "We couldn't reach OneJoy just now. Your comment is still here, so try again." };
  }
}

function CommentBox({ point, viewerId }: { point: Point; viewerId: string }) {
  const id = useId();
  const [body, setBody] = useState("");
  const [state, action, pending] = useActionState(post, undefined);
  const [, start] = useTransition();
  const words = countWords(body);
  const kept = `comment:${viewerId}:${point.id}`;
  useEffect(() => {
    const unsent = readUnsent(kept);
    if (!unsent) return;
    const frame = requestAnimationFrame(() => setBody((now) => now || unsent.text));
    return () => cancelAnimationFrame(frame);
  }, [kept]);
  useEffect(() => {
    if (state?.ok) keepUnsent(kept, null);
  }, [state, kept]);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    start(() => action(data));
  }
  return (
    <form onSubmit={submit} className="grid gap-2.5 py-2">
      <input type="hidden" name="pointId" value={point.id} />
      <label htmlFor={id} className="text-[0.9375rem] font-semibold">
        Your comment on the {point.side}&apos;s point
      </label>
      <Textarea
        id={id}
        name="body"
        value={body}
        onChange={(e) => {
          setBody(e.target.value);
          keepUnsent(kept, e.target.value.trim() ? { text: e.target.value, at: 0 } : null);
        }}
        placeholder="What was strong, or what did it miss?"
        aria-describedby={`${id}-hint`}
      />
      <FormError message={state?.error} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span
          id={`${id}-hint`}
          className={`text-sm ${words > LIMITS.comment ? "text-danger font-semibold" : "text-muted"}`}
        >
          {words === 0
            ? `One comment on each point, up to ${LIMITS.comment} words.`
            : `${words} of ${LIMITS.comment} words`}
        </span>
        <Button variant="secondary" disabled={pending}>
          {pending ? "Posting…" : "Post comment"}
        </Button>
      </div>
    </form>
  );
}

/**
 * What readers said about a point, folded away until someone opens it, and a box for the one comment each
 * reader gets on it.
 */
export function Comments({
  point,
  comments,
  viewerId,
  canComment,
  canDelete,
  canModerate,
}: {
  point: Point;
  comments: DebateComment[];
  viewerId: string;
  /** This person is a reader, and the debate is still going. */
  canComment: boolean;
  /** Anyone but the demo account: they can delete their own, and report others'. */
  canDelete: boolean;
  canModerate: boolean;
}) {
  const mine = comments.find((c) => c.author_id === viewerId);
  const shown = comments.filter((c) => !c.deleted);
  if (shown.length === 0 && (!canComment || mine)) return null;
  return (
    <details className="group/comments mt-3 max-w-[68ch]">
      <summary className="text-muted hover:text-ink inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <MessageCircle size={16} aria-hidden />
        {shown.length === 0
          ? "Add a comment"
          : `${shown.length} ${shown.length === 1 ? "comment" : "comments"}`}
        <ChevronDown size={16} aria-hidden className="group-open/comments:rotate-180" />
      </summary>
      {canComment && !mine && <CommentBox point={point} viewerId={viewerId} />}
      {canComment && mine && <p className="text-muted py-2 text-sm">You&apos;ve commented on this point.</p>}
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
            <DebateMenu
              debateId={c.debate_id}
              kind="comment"
              target={c.id}
              name={c.author_name}
              canReport={canDelete && c.author_id !== viewerId}
              adminItems={
                canModerate
                  ? [
                      {
                        label: "Take down this comment",
                        confirm: `Take down ${c.author_name}'s comment? Nobody will see it, and they can't write another on this point.`,
                        action: takeDownAction.bind(null, "comment", c.id),
                      },
                    ]
                  : []
              }
            />
          </li>
        ))}
      </ul>
    </details>
  );
}
