import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type Variant = "primary" | "secondary" | "ghost" | "danger" | "destructive";
const variants: Record<Variant, string> = {
  // Joy yellow, a touch lighter at the top, sitting on a darker yellow edge that presses in.
  primary:
    "bg-linear-to-b from-sun-300 to-sun-500 text-primary-ink shadow-[0_2px_0_var(--y-600)] hover:from-sun-500 active:translate-y-px active:shadow-none",
  secondary: "border border-line bg-surface text-ink hover:border-sun-300 hover:bg-wash",
  ghost: "text-muted hover:text-ink hover:bg-wash",
  danger: "bg-surface-2 text-danger hover:bg-line",
  // Solid red, for leaving: Sign out.
  destructive: "bg-danger text-bg hover:brightness-95",
};
const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed disabled:active:translate-y-0";

export function Button({
  variant = "primary",
  className,
  ...p
}: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={cx(base, variants[variant], className)} {...p} />;
}

export function LinkButton({
  variant = "primary",
  className,
  ...p
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cx(base, variants[variant], className)} {...p} />;
}

/** A quiet tinted panel for forms and grouped settings. Feeds and lists don't use it. */
export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div className={cx("bg-surface-2 rounded-2xl p-5", className)} {...p} />;
}

// Fields sit slightly tinted, then light up with a soft yellow ring when you're typing in them.
const fieldShape =
  "w-full min-w-0 rounded-xl border px-3 py-2.5 text-base text-ink placeholder:text-muted transition focus:border-sun-600 focus:ring-4 focus:ring-soft focus:outline-none";
const field = `${fieldShape} border-line bg-surface-2 focus:bg-surface`;

/** `bright` stands out from the page, for a box people should notice, like a search. */
export function Input({ bright, className, ...p }: ComponentProps<"input"> & { bright?: boolean }) {
  return (
    <input className={cx(bright ? `${fieldShape} border-field-line bg-field` : field, className)} {...p} />
  );
}
export function Textarea({ className, ...p }: ComponentProps<"textarea">) {
  return <textarea className={cx(field, "min-h-24", className)} {...p} />;
}
export function Select({ className, ...p }: ComponentProps<"select">) {
  return <select className={cx(field, className)} {...p} />;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block min-w-0 space-y-2">
      <span className="text-muted block font-mono text-[0.6875rem] font-semibold tracking-wider uppercase">
        {label}
      </span>
      {children}
      {hint && <span className="text-muted block text-xs">{hint}</span>}
    </label>
  );
}

/** An error line, with an optional bulleted list of what to fix under it (every bad @ quote, say). */
export function FormError({ message, items }: { message?: string | null; items?: string[] }) {
  if (!message) return null;
  if (!items?.length) {
    return (
      <p role="alert" className="text-danger text-sm font-medium">
        {message}
      </p>
    );
  }
  return (
    <div
      role="alert"
      className="border-danger/40 bg-danger/5 text-danger rounded-lg border px-3 py-2 text-sm"
    >
      <p className="font-medium">{message}</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        {items.map((item, i) => (
          <li key={i} className="wrap-anywhere">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Badge({ className, ...p }: ComponentProps<"span">) {
  return (
    <span
      className={cx(
        "bg-surface-2 text-muted inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
        className,
      )}
      {...p}
    />
  );
}

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="font-display text-4xl leading-tight sm:text-5xl">{children}</h1>
      {sub && <p className="text-muted mt-1">{sub}</p>}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 className="font-display text-2xl leading-tight">{children}</h2>
      {action}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("bg-surface-2 animate-pulse rounded-2xl", className)} />;
}

export { cx };
