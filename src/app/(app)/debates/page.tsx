import { Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DebateCard } from "@/components/debates/DebateCard";
import { PenaltyNote } from "@/components/debates/PenaltyNote";
import { LinkButton, Skeleton } from "@/components/ui";
import { debatesEnabled, getPenalty, listDebates, TABS, type Tab } from "@/lib/debate-queries";
import { requireViewer } from "@/lib/queries";

export const metadata = { title: "Debates" };

type Search = Promise<{ tab?: string }>;

const LABELS: Record<Tab, string> = {
  open: "Open to join",
  running: "Running",
  closed: "Closed",
  mine: "Mine",
};
const EMPTY: Record<Tab, string> = {
  open: "No debates are waiting for people right now. Start one and see who takes the other side.",
  running: "Nothing is being debated right now.",
  closed: "No debates have finished yet.",
  mine: "You're not in any debates yet. Start one, or ask to join one that's open.",
};

export default function DebatesPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense
      fallback={
        <div data-wide className="grid gap-6">
          <Skeleton className="h-14 w-60" />
          <Skeleton className="h-96" />
        </div>
      }
    >
      <Debates searchParams={searchParams} />
    </Suspense>
  );
}

async function Debates({ searchParams }: { searchParams: Search }) {
  const viewer = await requireViewer();
  if (!(await debatesEnabled())) notFound();
  const asked = (await searchParams).tab;
  const tab = TABS.find((t) => t === asked) ?? "open";
  const [debates, penalty] = await Promise.all([listDebates(tab), getPenalty()]);
  const now = new Date();
  return (
    <div data-wide className="@container">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">Debates</h1>
        {!viewer.profile.is_demo && !penalty && (
          <LinkButton href="/debates/new">
            <Plus size={16} aria-hidden />
            Start a debate
          </LinkButton>
        )}
      </div>
      {penalty && <PenaltyNote until={penalty.until} timeZone={viewer.profile.timezone} />}
      <nav
        aria-label="Which debates"
        className="border-line mt-6 flex [scrollbar-width:none] gap-1 overflow-x-auto overflow-y-hidden border-b"
      >
        {TABS.map((t) => (
          <Link
            key={t}
            href={t === "open" ? "/debates" : `/debates?tab=${t}`}
            aria-current={t === tab ? "page" : undefined}
            className="text-muted hover:text-ink aria-[current=page]:text-ink aria-[current=page]:border-sun-500 border-b-[3px] border-transparent px-3 py-3 text-[0.90625rem] font-semibold whitespace-nowrap focus-visible:-outline-offset-2"
          >
            {LABELS[t]}
          </Link>
        ))}
      </nav>
      {debates.length === 0 ? (
        <p className="text-muted py-8">{EMPTY[tab]}</p>
      ) : (
        <div className="mt-6 grid gap-4">
          {debates.map((d) => (
            <DebateCard key={d.id} debate={d} timeZone={viewer.profile.timezone} now={now} />
          ))}
        </div>
      )}
    </div>
  );
}
