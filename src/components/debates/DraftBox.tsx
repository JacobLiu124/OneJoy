"use client";

import { Check, Lock, PenLine, TriangleAlert, Undo2 } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState, useTransition } from "react";
import {
  type DraftResult,
  draftVersionsAction,
  markReadyAction,
  releaseDraftAction,
  saveDraftAction,
  sendPointAction,
} from "@/app/(app)/debates/actions";
import { PointText } from "@/components/debates/PointText";
import { Dialog } from "@/components/Dialog";
import { Button, FormError, Textarea } from "@/components/ui";
import type { Draft, DraftVersion } from "@/lib/debate-queries";
import { LIMITS } from "@/lib/debates";
import { ago } from "@/lib/format";
import { toEditable } from "@/lib/quotes";
import { keepUnsent, readUnsent } from "@/lib/unsent";
import { countWords } from "@/lib/words";

const SAVE_AFTER_MS = 2000;
const RETRY_AFTER_MS = 10_000;
const SEND_WARNING = "Once it's sent, it can't be changed. Send it?";
const firstName = (name: string) => name.split(" ")[0];

function Note({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div
      role="status"
      className="bg-wash border-sun-300 dark:border-sun-500/30 mb-3.5 flex gap-2.5 rounded-xl border px-3.5 py-3 text-[0.90625rem]"
    >
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Bar({ words, children }: { words: number; children?: ReactNode }) {
  return (
    <div className="text-muted mt-2 mb-3.5 flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm">
      <span className={words > LIMITS.point ? "text-danger font-semibold tabular-nums" : "tabular-nums"}>
        {words} of {LIMITS.point} words
      </span>
      {children}
    </div>
  );
}

function Versions({
  debateId,
  timeZone,
  onPick,
}: {
  debateId: string;
  timeZone: string;
  onPick: (body: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState<{ versions: DraftVersion[]; at: Date }>();
  const show = async () => {
    setOpen(true);
    setLoaded({ versions: await draftVersionsAction(debateId), at: new Date() });
  };
  return (
    <>
      <Button type="button" variant="ghost" className="px-3" onClick={show}>
        <Undo2 size={16} aria-hidden />
        Earlier versions
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Earlier versions">
        {!loaded && <p className="text-muted">Opening…</p>}
        {loaded?.versions.length === 0 && (
          <p className="text-muted">Nothing yet. We keep a copy every few minutes as your team writes.</p>
        )}
        <ul className="divide-line max-h-[60vh] divide-y overflow-y-auto">
          {loaded?.versions.map((v) => (
            <li key={v.id} className="grid justify-items-start gap-2 py-4">
              <p className="text-muted text-sm">
                {v.saved_name}, {ago(v.saved_at, timeZone, loaded.at)}. {countWords(v.body)} words.
              </p>
              <p className="line-clamp-4 text-[0.9375rem] wrap-anywhere whitespace-pre-wrap">
                {toEditable(v.body)}
              </p>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  onPick(toEditable(v.body));
                  setOpen(false);
                }}
              >
                Bring this one back
              </Button>
            </li>
          ))}
        </ul>
      </Dialog>
    </>
  );
}

type Props = {
  debateId: string;
  turn: number;
  label: string;
  hint?: string;
  draft: Draft | null;
  viewerId: string;
  /** Everyone else on this side. */
  teammates: string[];
  /** The teammate who wrote the saved version, if it wasn't this person. */
  writtenBy?: string;
  /** A captain may send alone near the end of a turn. */
  canSendAlone: boolean;
  timeZone: string;
  now: string;
};

/**
 * A team's private draft. One person writes at a time, and it saves itself. What someone has typed is
 * never replaced: if a teammate got there first, they're told, and choose which text to keep. Until it's
 * saved, a copy stays in this browser tab, so losing the connection or the page doesn't lose it.
 */
export function DraftBox(props: Props) {
  const { debateId, turn, label, hint, draft, viewerId, teammates, writtenBy, timeZone, now } = props;
  const id = useId();
  const saved = { body: toEditable(draft?.body ?? ""), version: draft?.version ?? 0 };

  const [text, setText] = useState(saved.body);
  const [base, setBase] = useState(saved); // the saved version that `text` started from
  const [status, setStatus] = useState<"still" | "typed" | "saving" | "conflict">("still");
  const [editing, setEditing] = useState(false);
  const [problem, setProblem] = useState<DraftResult>();
  const [busy, startBusy] = useTransition();

  // Someone else's newer version replaces ours only when we have nothing of our own waiting.
  if (status === "still" && saved.version > base.version) {
    setBase(saved);
    setText(saved.body);
  }

  // Handlers and timers need today's values, not those from when they were set up.
  const live = useRef({ text, base, status, editing });
  useEffect(() => {
    live.current = { text, base, status, editing };
  });
  const isOpen = useRef(true);
  const kept = `draft:${viewerId}:${debateId}:${turn}`;

  /** Changes what's in the box and which saved version it belongs to, and keeps a copy of anything unsaved. */
  function put(change: Partial<(typeof live)["current"]>) {
    const next = Object.assign(live.current, change);
    setText(next.text);
    setBase(next.base);
    setStatus(next.status);
    setEditing(next.editing);
    keepUnsent(kept, next.text === next.base.body ? null : { text: next.text, at: next.base.version });
  }

  // Saves and sends go one at a time, each starting from the version the last one left.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  function inTurn<T>(job: () => Promise<T>): Promise<T> {
    const result = queue.current.then(job);
    queue.current = result.catch(() => {});
    return result;
  }

  const saveLater = useRef<ReturnType<typeof setTimeout>>(undefined);
  function saveAfter(ms: number) {
    clearTimeout(saveLater.current);
    if (isOpen.current) saveLater.current = setTimeout(save, ms);
  }

  /** `body` is now the saved version. Anything typed since still has to be saved. */
  function savedAs(body: string, version: number) {
    const isAll = live.current.text === body;
    put({ base: { body, version }, status: isAll ? "still" : "typed" });
    if (!isAll) saveAfter(SAVE_AFTER_MS);
  }

  const keepCopy = useRef(false); // the next save brings an older version back
  /** Saves what's typed, if it isn't saved already. False if it couldn't be. */
  function save(): Promise<boolean> {
    return inTurn(async () => {
      const { text: body, base: from } = live.current;
      if (body === from.body) return true;
      put({ status: "saving" });
      const result = await saveDraftAction(debateId, turn, body, from.version, keepCopy.current).catch(
        () => null,
      );
      if (result?.version !== undefined) {
        keepCopy.current = false;
        setProblem(undefined);
        savedAs(body, result.version);
        return true;
      }
      put({ status: result?.conflict ? "conflict" : "typed" });
      setProblem(result ?? { error: "We couldn't save just now. Your text is still here." });
      if (!result) saveAfter(RETRY_AFTER_MS);
      return false;
    });
  }

  function type(body: string) {
    if (live.current.status === "conflict") return put({ text: body });
    put({ text: body, status: "typed", editing: true });
    saveAfter(SAVE_AFTER_MS);
  }

  async function bringBack(body: string) {
    clearTimeout(saveLater.current);
    if (!(await save())) return; // what's in the box has to be safe first
    keepCopy.current = true;
    type(body);
    void save();
  }

  // Going to another page saves what's left and lets a teammate carry on. Coming back, anything that
  // never reached the server is put back in the box.
  const come = useRef(() => {});
  const leave = useRef(() => {});
  useEffect(() => {
    come.current = () => {
      isOpen.current = true;
      const { text: shown, base: from } = live.current;
      const unsent = readUnsent(kept);
      if (!unsent || shown !== from.body) return;
      if (unsent.text === from.body) return keepUnsent(kept, null);
      const isCurrent = unsent.at === from.version;
      live.current.text = unsent.text;
      live.current.base = { ...from, version: unsent.at };
      put({ editing: true, status: isCurrent ? "typed" : "conflict" });
      if (isCurrent) saveAfter(0);
    };
    leave.current = () => {
      isOpen.current = false;
      clearTimeout(saveLater.current);
      if (live.current.status === "conflict" || !live.current.editing) return;
      void save()
        .then(() => releaseDraftAction(debateId))
        .catch(() => {});
    };
  });
  useEffect(() => {
    come.current();
    return () => leave.current();
  }, []);

  function finish(send: (version: number, body: string) => Promise<DraftResult>) {
    clearTimeout(saveLater.current);
    startBusy(async () => {
      const result = await inTurn(async () => {
        const { text: body, base: from } = live.current;
        const answer = await send(from.version, body).catch(() => null);
        if (answer?.version !== undefined) savedAs(body, answer.version);
        else if (answer?.conflict) put({ status: "conflict" });
        else if (body !== from.body) saveAfter(RETRY_AFTER_MS);
        return (
          answer ?? { error: "We couldn't reach OneJoy just now. Your text is still here, so try again." }
        );
      });
      setProblem(result.error ? result : undefined);
      if (!result.error && live.current.status === "still") put({ editing: false });
    });
  }
  const sendMine = () => {
    if (window.confirm(SEND_WARNING)) finish((v, body) => sendPointAction(debateId, turn, v, body));
  };
  /** Sends the team's saved version as it stands: approving it, or a captain acting alone. */
  const sendSaved = () => {
    if (window.confirm(SEND_WARNING)) finish(() => sendPointAction(debateId, turn, draft!.version));
  };

  const others = teammates.length === 1 ? firstName(teammates[0]) : "a teammate";
  const words = countWords(text);
  // Two people have to agree on a point, so whoever wrote it says it's ready and someone else approves.
  const waitFor =
    writtenBy && text === saved.body && base.version === saved.version ? firstName(writtenBy) : null;
  const lockedBy = draft?.locked_by && draft.locked_by !== viewerId ? draft.locked_name : null;
  const readOnly = (
    <div className="border-line bg-surface-2 rounded-xl border p-4">
      <PointText text={draft?.body ?? ""} />
    </div>
  );
  const errors = <FormError message={problem?.error} items={problem?.problems} />;
  const takeTheirs = () => {
    setProblem(undefined);
    put({ text: saved.body, base: saved, status: "still", editing: false });
  };

  if (status === "conflict") {
    const writer = lockedBy ?? (draft?.updated_by === viewerId ? null : draft?.updated_name);
    return (
      <>
        <Note icon={<TriangleAlert size={17} aria-hidden />}>
          <b>
            {writer
              ? `${firstName(writer)} ${lockedBy ? "is writing." : "changed the draft."}`
              : "There's a newer saved version."}
          </b>{" "}
          What you typed is below, but it isn&apos;t saved. Copy anything you want to keep before you switch.
          <span className="mt-2.5 flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={takeTheirs}>
              Show the team&apos;s version
            </Button>
            {!lockedBy && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  put({ base: saved, status: "typed", editing: true });
                  void save();
                }}
              >
                Use mine instead
              </Button>
            )}
          </span>
        </Note>
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <Textarea id={id} value={text} onChange={(e) => type(e.target.value)} className="min-h-60 p-4" />
      </>
    );
  }

  if (lockedBy && !editing) {
    return (
      <>
        <Note icon={<Lock size={17} aria-hidden />}>
          <b>{firstName(lockedBy)} is writing.</b> You&apos;re seeing the latest saved version. You can take
          over when they stop for five minutes.
        </Note>
        {readOnly}
        <Bar words={countWords(draft!.body)}>
          <span>Saved {ago(draft!.updated_at, timeZone, new Date(now)).toLowerCase()}</span>
        </Bar>
        {errors}
        {props.canSendAlone && (
          <div className="grid justify-items-start gap-2">
            <p className="text-muted text-sm">
              Less than three hours are left, so as captain you can send this saved version without waiting.
            </p>
            <Button type="button" variant="secondary" disabled={busy} onClick={sendSaved}>
              {busy ? "Sending…" : "Send it now"}
            </Button>
          </div>
        )}
      </>
    );
  }

  // With nobody left to approve it, there's nothing to wait for: straight back to the box, which can send.
  if (draft?.ready_by && !editing && teammates.length > 0) {
    const mine = draft.ready_by === viewerId || draft.updated_by === viewerId;
    return (
      <>
        <Note icon={<Check size={17} aria-hidden />}>
          {mine ? (
            <>
              <b>You&apos;ve said this is ready.</b> Waiting for {others} to approve it.
            </>
          ) : (
            <>
              <b>{firstName(draft.ready_name ?? "Your teammate")} says this is ready.</b> Read it through.
              Once you approve, it&apos;s sent and can&apos;t be changed.
            </>
          )}
        </Note>
        {readOnly}
        <Bar words={countWords(draft.body)}>
          <span>Saved {ago(draft.updated_at, timeZone, new Date(now)).toLowerCase()}</span>
        </Bar>
        <div className="grid gap-3">
          {errors}
          <div className="flex flex-wrap gap-2">
            {!mine && (
              <Button type="button" disabled={busy} onClick={sendSaved}>
                {busy ? "Sending…" : "Approve and send"}
              </Button>
            )}
            {mine && props.canSendAlone && (
              <Button type="button" disabled={busy} onClick={sendMine}>
                Send it now
              </Button>
            )}
            <Button type="button" variant="secondary" disabled={busy} onClick={() => put({ editing: true })}>
              <PenLine size={16} aria-hidden />
              Keep editing
            </Button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      {hint && <p className="mb-2.5 text-[0.9375rem]">{hint}</p>}
      <Textarea
        id={id}
        value={text}
        onChange={(e) => type(e.target.value)}
        onBlur={() => status === "typed" && void save()}
        readOnly={busy}
        aria-describedby={`${id}-hint`}
        className="min-h-90 p-4 text-[1.0625rem] leading-relaxed"
      />
      <Bar words={words}>
        <span role="status">
          {status === "saving"
            ? "Saving…"
            : status === "typed"
              ? "Not saved yet"
              : base.version > 0 && "Saved"}
        </span>
      </Bar>
      <div className="grid gap-3">
        {errors}
        <div className="flex flex-wrap gap-2">
          {teammates.length === 0 ? (
            <Button type="button" disabled={busy} onClick={sendMine}>
              {busy ? "Sending…" : "Send"}
            </Button>
          ) : waitFor ? null : (
            <Button
              type="button"
              disabled={busy}
              onClick={() => finish((v, body) => markReadyAction(debateId, turn, body, v))}
            >
              {busy ? "Saving…" : `Ready for ${others} to approve`}
            </Button>
          )}
          {teammates.length > 0 && props.canSendAlone && (
            <Button type="button" variant="secondary" disabled={busy} onClick={sendMine}>
              Send it now
            </Button>
          )}
          {base.version > 1 && <Versions debateId={debateId} timeZone={timeZone} onPick={bringBack} />}
        </div>
        {waitFor && (
          <p className="text-muted text-sm">
            {waitFor} wrote this, so {waitFor} has to say it&apos;s ready. Or change something, and you can.
          </p>
        )}
        {teammates.length > 0 && props.canSendAlone && (
          <p className="text-muted text-sm">
            Less than three hours are left, so as captain you can send it without waiting for approval.
          </p>
        )}
        <p id={`${id}-hint`} className="text-muted text-sm">
          Quote a passage with @, like @john3:16. Only your team can see this draft.
        </p>
      </div>
    </>
  );
}
