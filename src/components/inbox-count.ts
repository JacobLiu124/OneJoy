"use client";

import { useSyncExternalStore } from "react";

/** How much is waiting in the Inbox, and when we looked. */
export type InboxCount = { unread: number; at: string };

// The layout isn't drawn again when someone moves between pages, so its count can be older than the
// one on Today. Whoever learns a newer number reports it here, and everything shows the newest.
const NONE: InboxCount = { unread: 0, at: "" };
let latest = NONE;
const listeners = new Set<() => void>();

export function reportInboxCount(count: InboxCount) {
  if (count.at <= latest.at) return;
  latest = count;
  listeners.forEach((tell) => tell());
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};

/** The newer of what this component was given and what's been reported since. */
export function useInboxCount(given: InboxCount): number {
  const reported = useSyncExternalStore(
    subscribe,
    () => latest,
    () => NONE,
  );
  return (reported.at > given.at ? reported : given).unread;
}
