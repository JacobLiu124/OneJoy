"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useTransition } from "react";
import { markUpdatesReadAction } from "@/app/(app)/debates/actions";
import { type InboxCount, reportInboxCount, useInboxCount } from "@/components/inbox-count";
import { cx } from "@/components/ui";

/** Marks the updates on this page read, and drops the count to what still needs an answer. */
async function markRead(at: string, tasks: number) {
  const result = await markUpdatesReadAction(at);
  // One character longer sorts just after `at`, so this count replaces the page's own but not a newer one.
  if (!result?.error) reportInboxCount({ unread: tasks, at: `${at}+` });
}

type Marking = { at: string; tasks: number; newUpdates: boolean };

/** The way to the Inbox from the top of Today: a quiet outline, or lit with a letter dropping in. */
export function InboxIcon({ inbox, marking }: { inbox: InboxCount; marking: Marking }) {
  const { unread, at } = inbox;
  useEffect(() => reportInboxCount({ unread, at }), [unread, at]);
  const n = useInboxCount(inbox);
  return (
    <a
      href="#inbox"
      aria-label={`Inbox, ${n ? `${n} new` : "nothing new"}`}
      onClick={(e) => {
        e.preventDefault();
        const box = document.getElementById("inbox");
        const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
        box?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
        box?.focus({ preventScroll: true });
        if (marking.newUpdates) void markRead(marking.at, marking.tasks);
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
    </a>
  );
}

/** A link inside an update. Following it counts as having read them. */
export function UpdateLink({
  href,
  marking,
  children,
}: {
  href: string;
  marking: Marking;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={() => marking.newUpdates && void markRead(marking.at, marking.tasks)}
      className="decoration-sun-500 font-semibold underline-offset-4 hover:underline"
    >
      {children}
    </Link>
  );
}

export function MarkAsRead({ marking }: { marking: Marking }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await markRead(marking.at, marking.tasks);
          router.refresh();
        })
      }
      className="text-accent min-h-11 text-sm font-medium hover:underline disabled:opacity-50"
    >
      Mark as read
    </button>
  );
}
