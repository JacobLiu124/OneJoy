"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { timeLeft, turnShare } from "@/lib/debates";

/** The time now, starting from the server's so the first draw matches, then moving on by itself. */
function useNow(start: string): Date {
  const [now, setNow] = useState(() => new Date(start));
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const timer = setInterval(tick, 15_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

export function Countdown({ deadline, now }: { deadline: string; now: string }) {
  return <>{timeLeft(deadline, useNow(now))}</>;
}

/** How much of the current turn has gone, as a bar. */
export function TurnProgress({
  deadline,
  turnHours,
  now,
}: {
  deadline: string;
  turnHours: number;
  now: string;
}) {
  const gone = `${Math.round(turnShare(deadline, turnHours, useNow(now)) * 100)}%`;
  return <span className="bg-ink absolute inset-y-0 left-0 rounded-full" style={{ width: gone }} />;
}

/**
 * Looks for news every 30 seconds while someone is looking at the page. It checks that the server answers
 * first: without a connection, `refresh` swaps the whole page for the browser's offline screen.
 */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const answer = await fetch("/robots.txt", { method: "HEAD", cache: "no-store" }).catch(() => null);
      if (answer?.ok) router.refresh();
    }, 30_000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
