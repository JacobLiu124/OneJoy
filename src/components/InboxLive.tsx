"use client";

import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { markUpdatesReadAction } from "@/app/(app)/debates/actions";
import { Dialog } from "@/components/Dialog";
import { reportInboxCount, useInboxCount } from "@/components/inbox-count";
import { cx } from "@/components/ui";

type Section = "needs" | "updates";

/**
 * The Inbox: an icon at the top of Today, quiet or lit with a letter dropping in, and the popup it opens.
 * It opens on what needs an answer, or on the updates if they're all that's new. Seeing the updates marks
 * them read.
 */
export function InboxPopup({
  at,
  tasks,
  news,
  readOnly,
  needsYou,
  updates,
}: {
  /** When the server looked. */
  at: string;
  tasks: number;
  /** Updates not read yet. */
  news: number;
  readOnly: boolean;
  needsYou: ReactNode;
  updates: ReactNode;
}) {
  const unread = tasks + news;
  useEffect(() => reportInboxCount({ unread, at }), [unread, at]);
  const n = useInboxCount({ unread, at });

  const id = useId();
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<Section>("needs");
  const [readAt, setReadAt] = useState(""); // the `at` whose updates have been marked read
  const newUpdates = readAt === at ? 0 : news;

  const body = useRef<HTMLDivElement>(null);
  // Today stays loaded, but hidden, after someone moves on. An open popup would still block the next page.
  useEffect(() => {
    const dialog = body.current?.closest("dialog");
    return () => dialog?.close();
  }, []);

  const focusTab = (to: Section) => document.getElementById(`${id}-${to}-tab`)?.focus();
  useEffect(() => {
    if (open) body.current?.querySelector<HTMLElement>("[aria-selected=true]")?.focus();
  }, [open]);

  function show(to: Section) {
    setSection(to);
    if (to !== "updates" || !newUpdates || readOnly) return;
    void markUpdatesReadAction(at)
      .then((result) => {
        if (result?.error) return;
        setReadAt(at);
        // One character longer sorts just after `at`, so this count replaces the page's own but not a newer one.
        reportInboxCount({ unread: tasks, at: `${at}+` });
      })
      .catch(() => {}); // no connection: they stay new
  }

  const sections = [
    {
      key: "needs" as const,
      name: "Needs you",
      count: tasks,
      unit: "waiting",
      list: needsYou,
      none: "Nothing needs you right now.",
    },
    {
      key: "updates" as const,
      name: "Updates",
      count: newUpdates,
      unit: "new",
      list: updates,
      none: "No updates yet.",
    },
  ];

  function swap(e: KeyboardEvent) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const to = section === "needs" ? "updates" : "needs";
    show(to);
    focusTab(to);
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Inbox, ${n ? `${n} new` : "nothing new"}`}
        onClick={() => {
          setOpen(true);
          show(!tasks && newUpdates ? "updates" : "needs");
        }}
        className={cx("tray shrink-0", n > 0 && "tray-lit")}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          className="size-5"
        >
          {n > 0 && (
            <g className="tray-letter">
              <rect x="7" y="2.5" width="10" height="7" rx="1.2" />
              <path d="m7.4 3.4 4.6 3.4 4.6-3.4" />
            </g>
          )}
          <path d="M22 12h-6l-2 3h-4l-2-3H2" />
          <path
            d={
              n > 0
                ? "M6 8.5H4.2L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-2.2-3.5H18"
                : "M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"
            }
          />
        </svg>
        {n > 0 && <span className="tray-count">{n > 99 ? "99+" : n}</span>}
      </button>

      <Dialog open={open} onClose={() => setOpen(false)} title="Inbox" closeOutside>
        {/* Following a link leaves the Inbox, so the popup closes behind it. */}
        <div ref={body} onClick={(e) => (e.target as Element).closest("a") && setOpen(false)}>
          <div
            role="tablist"
            aria-label="Inbox"
            onKeyDown={swap}
            className="border-line grid grid-cols-2 rounded-3xl border p-1 text-[0.9375rem]"
          >
            {sections.map((s) => (
              <button
                key={s.key}
                type="button"
                role="tab"
                id={`${id}-${s.key}-tab`}
                aria-controls={`${id}-${s.key}`}
                aria-selected={section === s.key}
                aria-label={s.count ? `${s.name}, ${s.count} ${s.unit}` : undefined}
                tabIndex={section === s.key ? 0 : -1}
                onClick={() => show(s.key)}
                className={cx(
                  "flex min-h-11 flex-wrap items-center justify-center gap-x-2 rounded-[1.25rem] px-1 py-1 leading-tight font-semibold",
                  section === s.key ? "bg-primary text-primary-ink" : "text-muted hover:text-ink",
                )}
              >
                {s.name}
                {s.count > 0 && (
                  <span className="bg-ink text-bg min-w-5 rounded-full px-1.5 text-center text-xs leading-5 tabular-nums">
                    {s.count > 99 ? "99+" : s.count}
                  </span>
                )}
              </button>
            ))}
          </div>
          {/* One height for both, so swapping doesn't make the popup jump. */}
          {sections.map((s) => (
            <div
              key={s.key}
              role="tabpanel"
              id={`${id}-${s.key}`}
              aria-labelledby={`${id}-${s.key}-tab`}
              hidden={section !== s.key}
              className="@container -mx-1 mt-3 h-[min(26rem,calc(100dvh-13rem))] overflow-y-auto overscroll-contain px-1"
            >
              {s.list || <p className="text-muted grid h-full place-items-center text-center">{s.none}</p>}
            </div>
          ))}
        </div>
      </Dialog>
    </>
  );
}
