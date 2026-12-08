"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui";

/** Never shows the error itself: server errors carry only a digest, and client ones may hold details. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <h1 className="font-display text-4xl leading-tight">Something went wrong</h1>
      <p className="text-muted mt-3">
        Sorry about that. Try again, and if it keeps happening, come back a little later.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button onClick={() => retry()} className="px-6">
          Try again
        </Button>
        <Link
          href="/"
          className="text-muted hover:text-ink inline-flex min-h-11 items-center px-3 text-sm underline"
        >
          Go home
        </Link>
      </div>
    </main>
  );
}
