import { connection } from "next/server";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { LinkButton } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Page not found" };

/** Signed in, the way back is Today; signed out, it's the landing page. Reads cookies, so it streams. */
async function WayBack() {
  // The session check compares token expiry with the clock, so it must run at request time.
  await connection();
  const { data } = await (await createClient()).auth.getClaims();
  return data?.claims?.sub ? <Back href="/today" label="Go to Today" /> : <Back href="/" label="Go home" />;
}

function Back({ href, label }: { href: string; label: string }) {
  return (
    <LinkButton href={href} className="mt-8 px-6">
      {label}
    </LinkButton>
  );
}

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <Logo className="mb-10 text-2xl" />
      <h1 className="font-display text-4xl leading-tight">This page isn&apos;t here</h1>
      <p className="text-muted mt-3">The link may be old, or the page may have moved.</p>
      <Suspense fallback={<Back href="/" label="Go home" />}>
        <WayBack />
      </Suspense>
    </main>
  );
}
