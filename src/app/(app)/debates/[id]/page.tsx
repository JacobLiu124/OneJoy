import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { debatesEnabled, getDebate } from "@/lib/debate-queries";
import { requireViewer } from "@/lib/queries";

export const metadata = { title: "Debate" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ missed?: string }> };

export default function DebatePage(props: Props) {
  return (
    <Suspense
      fallback={
        <div data-wide>
          <Skeleton className="h-96" />
        </div>
      }
    >
      <DebateView {...props} />
    </Suspense>
  );
}

async function DebateView({ params, searchParams }: Props) {
  await requireViewer();
  if (!(await debatesEnabled())) notFound();
  const found = await getDebate((await params).id);
  if (!found) notFound();
  const missed = ((await searchParams).missed ?? "").split(",").filter((u) => /^[a-z0-9_]{1,40}$/.test(u));
  return (
    <div data-wide className="@container">
      {missed.length > 0 && (
        <p role="status" className="bg-wash border-sun-300 mb-6 rounded-xl border p-4 text-sm">
          Your debate is posted, but we couldn&apos;t invite {missed.map((u) => `@${u}`).join(" or ")}. Check
          the username, or ask someone else.
        </p>
      )}
      <h1 className="font-display text-5xl">{found.debate.statement}</h1>
    </div>
  );
}
