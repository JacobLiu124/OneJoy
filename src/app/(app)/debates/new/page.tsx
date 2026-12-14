import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/BackLink";
import { DebateForm } from "@/components/debates/DebateForm";
import { Skeleton } from "@/components/ui";
import { addDays, localToday } from "@/lib/dates";
import { debatesEnabled, getPenalty } from "@/lib/debate-queries";
import { utcToZoned } from "@/lib/debates";
import { requireViewer } from "@/lib/queries";

export const metadata = { title: "Start a debate" };

const DAY = 86_400_000;

export default function NewDebatePage() {
  return (
    <Suspense
      fallback={
        <div data-wide>
          <Skeleton className="h-96" />
        </div>
      }
    >
      <NewDebate />
    </Suspense>
  );
}

async function NewDebate() {
  const viewer = await requireViewer();
  if (!(await debatesEnabled())) notFound();
  if (viewer.profile.is_demo || (await getPenalty())) redirect("/debates");
  const timeZone = viewer.profile.timezone;
  const now = new Date().getTime();
  return (
    <div data-wide className="@container">
      <BackLink href="/debates">Debates</BackLink>
      <h1 className="font-display mt-2 text-4xl leading-tight sm:text-5xl">Start a debate</h1>
      <DebateForm
        earliest={utcToZoned(now + DAY, timeZone)}
        latest={utcToZoned(now + 7 * DAY, timeZone)}
        suggested={`${addDays(localToday(timeZone), 2)}T18:00`}
      />
    </div>
  );
}
