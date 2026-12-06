import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { YourShelf } from "@/components/YourShelf";
import { getShelf, requireViewer } from "@/lib/queries";
import { shelfSummary } from "@/lib/shelf";

export const metadata = { title: "Your Bible" };

export default function BiblePage() {
  return (
    <Suspense
      fallback={
        <div data-wide>
          <Skeleton className="h-96" />
        </div>
      }
    >
      <YourBible />
    </Suspense>
  );
}

/** The 66 books on two shelves. Only you see this page, and only you can mark your chapters. */
async function YourBible() {
  const viewer = await requireViewer();
  const shelf = await getShelf();
  return (
    <div data-wide className="grid gap-10">
      <header>
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">Your Bible</h1>
        <p className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <b className="font-display text-ink text-[4rem] leading-none font-normal tabular-nums">
            {shelf.chaptersRead.toLocaleString("en-US")}
          </b>
          <span className="text-muted font-mono text-sm">{shelfSummary(shelf)}</span>
        </p>
        <p className="text-muted mt-3">Pick a book to mark the chapters you&apos;ve read.</p>
      </header>
      <YourShelf shelf={shelf} readOnly={viewer.profile.is_demo} />
    </div>
  );
}
