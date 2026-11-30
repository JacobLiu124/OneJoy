"use client";

import { PenLine, X } from "lucide-react";
import { type FormEvent, useActionState, useEffect, useRef, useState, useTransition } from "react";
import { checkInAction, createReadingPostAction, undoCheckInAction } from "@/app/(app)/actions";
import { Star } from "@/components/Logo";
import { Button, Field, FormError, Input, Select, Textarea, cx } from "@/components/ui";
import type { GroupOption } from "@/lib/types";

const UNDO_WINDOW_MS = 10 * 60 * 1000;

type Props = {
  checkedIn: boolean;
  checkedInAt: string | null;
  readOnly: boolean;
  /** Today's chapter, if one is scheduled. "I read today" counts any reading either way. */
  chapter: string | null;
  groups: GroupOption[];
  defaultDestination: string;
};

/**
 * "I read today" and the reflection box. Checking in opens the box straight away with the cursor in
 * it. The box closes with its X, and "Write a reflection" opens or closes it at any time.
 */
export function ReadToday({ checkedIn, checkedInAt, readOnly, chapter, groups, defaultDestination }: Props) {
  const [open, setOpen] = useState(false);
  const [checkingIn, startCheckIn] = useTransition();
  const [checkInError, setCheckInError] = useState<string>();
  const [sharedTo, setSharedTo] = useState<string>();
  const focusOnOpen = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open && focusOnOpen.current) {
      focusOnOpen.current = false;
      // Wait for the box to start opening so the browser doesn't jump.
      const t = setTimeout(() => textareaRef.current?.focus({ preventScroll: true }), 200);
      return () => clearTimeout(t);
    }
  }, [open]);

  function openBox() {
    focusOnOpen.current = true;
    setSharedTo(undefined);
    setOpen(true);
  }

  function checkIn() {
    setCheckInError(undefined);
    startCheckIn(async () => {
      const result = await checkInAction();
      if (result?.error) setCheckInError(result.error);
      else openBox();
    });
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        {checkedIn ? (
          <ReadPill key={checkedInAt ?? "read"} checkedInAt={checkedInAt} readOnly={readOnly} />
        ) : (
          <Button
            type="button"
            onClick={checkIn}
            disabled={checkingIn || readOnly}
            title={readOnly ? "The demo is read-only" : undefined}
            className="group min-h-14 px-6 text-lg"
          >
            <Star className="size-6 fill-white drop-shadow-[0_1px_0_rgba(20,33,61,0.3)] transition-transform duration-500 group-hover:rotate-45" />
            {checkingIn ? "Saving…" : "I read today"}
          </Button>
        )}
        <Button
          ref={toggleRef}
          type="button"
          variant="secondary"
          aria-expanded={open}
          aria-controls="reflection-box"
          onClick={() => (open ? setOpen(false) : openBox())}
          className="aria-expanded:bg-soft min-h-14 px-5 text-base aria-expanded:border-transparent"
        >
          <PenLine size={18} aria-hidden />
          {open ? "Hide reflection" : "Write a reflection"}
        </Button>
        {!checkedIn && (
          <span className="text-muted text-sm">
            Counts for anything you read{chapter ? `, not only ${chapter}` : ""}.
          </span>
        )}
      </div>
      <div className="mt-2">
        <FormError message={checkInError} />
      </div>

      <div
        id="reflection-box"
        inert={!open}
        className={cx(
          "grid transition-[grid-template-rows,margin,visibility] duration-500 ease-[cubic-bezier(.3,.8,.2,1)]",
          open ? "visible mt-4 grid-rows-[1fr]" : "invisible grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          <ReflectionForm
            textareaRef={textareaRef}
            chapter={chapter}
            groups={groups}
            defaultDestination={defaultDestination}
            readOnly={readOnly}
            onClose={() => {
              setOpen(false);
              toggleRef.current?.focus();
            }}
            onShared={(where) => {
              setOpen(false);
              setSharedTo(where);
            }}
          />
        </div>
      </div>
      {sharedTo && (
        <p role="status" className="mt-4 text-sm">
          Shared to {sharedTo}.
        </p>
      )}
    </div>
  );
}

/** The "Read today" state, with Undo for the 10 minutes the database allows. */
function ReadPill({ checkedInAt, readOnly }: { checkedInAt: string | null; readOnly: boolean }) {
  const [undoing, startUndo] = useTransition();
  const [undoError, setUndoError] = useState<string>();
  // Worked out once per mount; the parent remounts this (via `key`) when the check-in changes.
  const [undoUntil] = useState(() =>
    checkedInAt && !readOnly ? Date.parse(checkedInAt) + UNDO_WINDOW_MS : 0,
  );
  const [canUndo, setCanUndo] = useState(() => undoUntil > Date.now());

  useEffect(() => {
    if (!undoUntil) return;
    const t = setTimeout(() => setCanUndo(false), Math.max(undoUntil - Date.now(), 0));
    return () => clearTimeout(t);
  }, [undoUntil]);

  return (
    <>
      <span
        role="status"
        className="bg-soft inline-flex min-h-14 items-center gap-2.5 rounded-xl px-5 font-semibold"
      >
        <Star className="fill-sun-600 dark:fill-sun-500 size-5" />
        Read today
      </span>
      {canUndo && (
        <button
          type="button"
          disabled={undoing}
          onClick={() => startUndo(async () => setUndoError((await undoCheckInAction())?.error))}
          className="text-accent min-h-11 px-1 text-sm underline underline-offset-4"
        >
          {undoing ? "Undoing…" : "Undo"}
        </button>
      )}
      <FormError message={undoError} />
    </>
  );
}

function ReflectionForm({
  textareaRef,
  chapter,
  groups,
  defaultDestination,
  readOnly,
  onClose,
  onShared,
}: {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  chapter: string | null;
  groups: GroupOption[];
  defaultDestination: string;
  readOnly: boolean;
  onClose: () => void;
  onShared: (where: string) => void;
}) {
  const [state, action, pending] = useActionState(createReadingPostAction, undefined);
  const [, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const lastDestination = useRef("");

  useEffect(() => {
    if (!state?.ok) return;
    formRef.current?.reset();
    onShared(lastDestination.current);
    // Only when a new result arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Submitted from onSubmit rather than `action`, so an error (say, a missing reflection) doesn't
  // wipe what was typed: React 19 resets a form after an `action` runs.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const select = form.elements.namedItem("destination") as HTMLSelectElement;
    lastDestination.current = select.selectedOptions[0]?.text ?? "the global thread";
    const data = new FormData(form);
    startTransition(() => action(data));
  }

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      aria-labelledby="reflection-title"
      className="border-line bg-surface relative grid gap-5 rounded-2xl border p-5 shadow-[0_0_0_4px_var(--wash)] sm:p-6"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close reflection"
        className="text-muted hover:bg-wash hover:text-ink absolute top-3.5 right-3.5 grid size-10 place-items-center rounded-lg transition-colors"
      >
        <X size={20} aria-hidden />
      </button>
      <h2 id="reflection-title" className="font-display pr-12 text-3xl leading-tight">
        What <span className="mark">stood out</span> to you?
      </h2>
      <div className="grid gap-x-5 gap-y-4 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
        <Field label="What you read">
          <Input
            name="readRef"
            maxLength={60}
            defaultValue={chapter ?? ""}
            placeholder="Psalm 23"
            autoComplete="off"
            className="font-mono text-sm"
          />
        </Field>
        <Field label="Share to">
          <Select name="destination" defaultValue={defaultDestination}>
            <option value="global">Global thread</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <Field label="Your reflection">
            <Textarea
              ref={textareaRef}
              name="body"
              maxLength={1000}
              placeholder="A verse, a question, something to pray about…"
              className="min-h-28 leading-relaxed"
            />
          </Field>
        </div>
        <Field label="Scripture (optional)">
          <Input
            name="verseRef"
            maxLength={60}
            placeholder="JHN 5:8"
            autoComplete="off"
            className="font-mono text-sm"
          />
        </Field>
        <Field label="Words of the verse (optional)">
          <Input name="verseText" maxLength={500} placeholder="Type it from your Bible." autoComplete="off" />
        </Field>
      </div>
      <FormError message={state?.error} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          disabled={pending || readOnly}
          title={readOnly ? "The demo is read-only" : undefined}
          className="min-h-12 px-6 text-base"
        >
          {pending ? "Sharing…" : "Share reflection"}
        </Button>
        <span className="text-muted text-sm">Defaults to the group you post in most.</span>
      </div>
    </form>
  );
}
