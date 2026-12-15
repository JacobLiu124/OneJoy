import { formatShortDay } from "@/lib/format";

/** Why someone on probation, or banned, has no buttons here. */
export function PenaltyNote({ until, timeZone }: { until: string | null; timeZone: string }) {
  return (
    <p className="bg-surface-2 my-4 rounded-xl p-4 text-[0.9375rem]">
      {until
        ? `You're on probation from debates until ${formatShortDay(until, timeZone)}.`
        : "You're banned from debates."}{" "}
      You can still read them, but you can&apos;t start, join or comment on one.
    </p>
  );
}
