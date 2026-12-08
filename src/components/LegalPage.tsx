import type { ReactNode } from "react";
import { BackLink } from "@/components/BackLink";
import { CONTACT_EMAIL } from "@/lib/site";

/** The frame the terms and privacy note share: a back link, the title, the date and plain sections. */
export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 leading-relaxed">
      <BackLink href="/">Back</BackLink>
      <h1 className="mt-4 text-3xl font-bold">{title}</h1>
      <p className="text-muted mt-2 text-sm">Last updated {updated}</p>
      <div className="text-muted mt-8 space-y-8">{children}</div>
    </main>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-ink text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function ContactLink() {
  return (
    <a className="text-accent underline" href={`mailto:${CONTACT_EMAIL}`}>
      {CONTACT_EMAIL}
    </a>
  );
}
