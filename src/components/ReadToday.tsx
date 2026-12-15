"use client";

import { PenLine, X } from "lucide-react";
import { type FormEvent, type MouseEvent, useEffect, useRef, useState, useTransition } from "react";
import {
  checkInAction,
  createReadingPostAction,
  logReadingAction,
  undoCheckInAction,
} from "@/app/(app)/actions";
import { Star } from "@/components/Logo";
import { type ShareGroup, ShareTo } from "@/components/ShareTo";
import { Button, Field, FormError, Input, Textarea, cx } from "@/components/ui";

type Props = {
  checkedIn: boolean;
  /** What you said you read today, if anything. */
  reading: string | null;
  /** Your likely next chapter, from Your Bible. */
  suggestion: string | null;
  readOnly: boolean;
  groups: ShareGroup[];
  defaultDestination: string;
  sharedGlobalToday: boolean;
};

type Ripple = { id: number; x: number; y: number };

// A pointer tap shouldn't leave a focus ring or hover state behind on a phone; keyboard focus stays.
const letGo = (e: MouseEvent<HTMLButtonElement>) => {
  if (e.detail > 0) e.currentTarget.blur();
};

/**
 * Log Read and the reflection box. One tap logs today and opens the box with "What you read" ready,
 * filled with your likely next chapter. The same button then says "Undo Today’s Read" and unmarks the
 * day, any time that day. The smaller "Write a reflection" button opens or closes the box at any time.
 */
export function ReadToday({
  checkedIn,
  reading,
  suggestion,
  readOnly,
  groups,
  defaultDestination,
  sharedGlobalToday,
}: Props) {
  const [open, setOpen] = useState(false);
  const [busy, startBusy] = useTransition();
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<string>();
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const focusOnOpen = useRef<"reading" | "body" | null>(null);
  const readingRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open || !focusOnOpen.current) return;
    // Wait for the box to start opening so the browser doesn't jump. Only forget the request once
    // it has happened: if this effect is cleaned up and run again first (a dev rebuild, Strict
    // Mode), the next run still focuses.
    const t = setTimeout(() => {
      const target = focusOnOpen.current === "reading" ? readingRef.current : bodyRef.current;
      focusOnOpen.current = null;
      target?.focus({ preventScroll: true });
      if (target instanceof HTMLInputElement) target.select();
    }, 200);
    return () => clearTimeout(t);
  }, [open]);

  function openBox(focus: "reading" | "body") {
    focusOnOpen.current = focus;
    setDone(undefined);
    setOpen(true);
  }

  function logRead(e: MouseEvent<HTMLButtonElement>) {
    letGo(e);
    if (!checkedIn) {
      const box = e.currentTarget.getBoundingClientRect();
      const id = Date.now();
      // A keyboard press has no pointer position: ripple from the middle.
      const x = e.detail > 0 ? e.clientX - box.left : box.width / 2;
      const y = e.detail > 0 ? e.clientY - box.top : box.height / 2;
      setRipples((r) => [...r, { id, x, y }]);
      setTimeout(() => setRipples((r) => r.filter((p) => p.id !== id)), 650);
    }
    setError(undefined);
    startBusy(async () => {
      const result = checkedIn ? await undoCheckInAction() : await checkInAction();
      if (result?.error) setError(result.error);
      else if (!checkedIn) openBox("reading");
      else setOpen(false);
    });
  }

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div
          className={cx(
            // On a phone, Log Read waits just above the bottom bar, where a thumb already is.
            // While the box is open it goes back into the page, so it never covers the form.
            !checkedIn &&
              !open &&
              "log-read-dock max-sm:fixed max-sm:inset-x-4 max-sm:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] max-sm:z-20",
          )}
        >
          <Button
            type="button"
            variant={checkedIn ? "secondary" : "primary"}
            aria-pressed={checkedIn}
            onClick={logRead}
            disabled={busy || readOnly}
            title={readOnly ? "The demo is read-only" : undefined}
            className={cx(
              "log-read group relative isolate min-h-16 w-full overflow-hidden text-lg focus-visible:ring-4 focus-visible:outline-none sm:w-auto",
              checkedIn
                ? "aria-pressed:bg-soft px-6 aria-pressed:border-transparent"
                : "focus-visible:ring-sun-300 px-10 text-xl shadow-[0_3px_0_var(--y-600),0_10px_24px_-10px_rgba(230,205,0,0.9)] hover:-translate-y-px active:translate-y-0.5 active:scale-[.98]",
            )}
          >
            {ripples.map((r) => (
              <span key={r.id} aria-hidden className="log-ripple" style={{ left: r.x, top: r.y }} />
            ))}
            <Star
              className={
                checkedIn
                  ? // Dark navy on the soft yellow; in dark mode navy would vanish, so it stays yellow.
                    "fill-primary-ink dark:fill-sun-500 size-6"
                  : // Same ink as the label, so it stands out on the yellow (white washed out).
                    "fill-primary-ink size-7 transition-transform duration-500 group-hover:rotate-45 group-active:rotate-90"
              }
            />
            {busy ? (checkedIn ? "Undoing…" : "Logging…") : checkedIn ? "Undo Today’s Read" : "Log Read"}
          </Button>
        </div>
        {/* Announces the change for screen readers; the heading and week show it on screen. */}
        <span role="status" className="sr-only">
          {checkedIn ? "Read today" : ""}
        </span>
        <Button
          ref={toggleRef}
          type="button"
          variant="ghost"
          aria-expanded={open}
          aria-controls="reflection-box"
          onClick={(e) => {
            letGo(e);
            if (open) setOpen(false);
            else openBox("body");
          }}
          className="aria-expanded:bg-soft aria-expanded:text-ink self-start sm:self-auto"
        >
          <PenLine size={16} aria-hidden />
          {open ? "Hide reflection" : "Write a reflection"}
        </Button>
      </div>
      <div className="mt-2">
        <FormError message={error} />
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
          <ReadingForm
            readingRef={readingRef}
            bodyRef={bodyRef}
            defaultReading={reading ?? suggestion ?? ""}
            groups={groups}
            defaultDestination={defaultDestination}
            sharedGlobalToday={sharedGlobalToday}
            readOnly={readOnly}
            onClose={() => {
              setOpen(false);
              toggleRef.current?.focus();
            }}
            onDone={(message) => {
              setOpen(false);
              setDone(message);
            }}
          />
        </div>
      </div>
      {done && (
        <p role="status" className="mt-4 text-sm">
          {done}
        </p>
      )}
    </div>
  );
}

function ReadingForm({
  readingRef,
  bodyRef,
  defaultReading,
  groups,
  defaultDestination,
  sharedGlobalToday,
  readOnly,
  onClose,
  onDone,
}: {
  readingRef: React.RefObject<HTMLInputElement | null>;
  bodyRef: React.RefObject<HTMLTextAreaElement | null>;
  defaultReading: string;
  groups: ShareGroup[];
  defaultDestination: string;
  sharedGlobalToday: boolean;
  readOnly: boolean;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [saving, startSaving] = useTransition();
  const [error, setError] = useState<string>();
  const [problems, setProblems] = useState<string[]>();
  const [hasReflection, setHasReflection] = useState(false);

  // Submitted from onSubmit and called directly, so an error doesn't wipe what was typed.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(undefined);
    setProblems(undefined);
    const form = e.currentTarget;
    const data = new FormData(form);
    const reading = String(data.get("readRef") ?? "").trim();
    if (hasReflection) {
      const names = data
        .getAll("destination")
        .map((id) => (id === "global" ? "the Global thread" : groups.find((g) => g.id === id)?.name))
        .filter(Boolean);
      startSaving(async () => {
        const result = await createReadingPostAction(undefined, data);
        if (result?.error) {
          setError(result.error);
          return setProblems(result.problems);
        }
        form.reset();
        setHasReflection(false);
        onDone(`Saved and shared to ${names.join(", ")}.`);
      });
      return;
    }
    startSaving(async () => {
      const result = await logReadingAction(reading);
      if (result?.error) setError(result.error);
      else onDone(reading ? `Saved: you read ${reading}.` : "Saved.");
    });
  }

  const pending = saving;
  return (
    <form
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
            ref={readingRef}
            name="readRef"
            maxLength={60}
            defaultValue={defaultReading}
            placeholder="Psalm 23"
            autoComplete="off"
            className="font-mono text-sm"
          />
        </Field>
        <div className="min-w-0 space-y-2">
          <span className="text-muted block font-mono text-[0.6875rem] font-semibold tracking-wider uppercase">
            Share to
          </span>
          <ShareTo groups={groups} defaults={[defaultDestination]} globalUsed={sharedGlobalToday} />
        </div>
        <div className="sm:col-span-2">
          <Field label="Your reflection (optional)" hint="Quote a passage with @, like @john3:16.">
            <Textarea
              ref={bodyRef}
              name="body"
              maxLength={1000}
              placeholder="A verse, a question, something to pray about…"
              onChange={(e) => setHasReflection(e.currentTarget.value.trim() !== "")}
              className="min-h-28 leading-relaxed"
            />
          </Field>
        </div>
      </div>
      <FormError message={error} items={problems} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          disabled={pending || readOnly}
          title={readOnly ? "The demo is read-only" : undefined}
          className="min-h-12 px-6 text-base"
        >
          {pending ? "Saving…" : hasReflection ? "Save and share" : "Save"}
        </Button>
        <span className="text-muted text-sm">
          {hasReflection ? "Shares your reflection to the streams you picked." : "Saves what you read today."}
        </span>
      </div>
    </form>
  );
}
