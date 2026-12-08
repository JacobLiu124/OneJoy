"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

type Theme = "light" | "dark" | "system";
const listeners = new Set<() => void>();

function read(): Theme {
  try {
    const t = localStorage.getItem("theme");
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function choose(t: Theme) {
  try {
    if (t === "system") localStorage.removeItem("theme");
    else localStorage.setItem("theme", t);
  } catch {}
  const dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  listeners.forEach((l) => l());
}

/** The theme actually showing, whatever was chosen. */
const shown = () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

/** One button that flips light and dark: round for tight headers like the landing page's, or a
 * full-width pill for the folded sidebar, matching the text-size buttons beside it. */
function IconToggle({ rail = false }: { rail?: boolean }) {
  const now = useSyncExternalStore(subscribe, shown, () => "light" as const);
  const next = now === "dark" ? "light" : "dark";
  const Icon = now === "dark" ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={() => choose(next)}
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
      className={
        rail
          ? "grid min-h-10 w-full place-items-center rounded-2xl bg-black/10 transition-colors hover:bg-black/15 dark:bg-white/5 dark:hover:bg-white/10"
          : "border-line text-ink hover:bg-wash grid size-11 shrink-0 place-items-center rounded-full border transition"
      }
    >
      <Icon size={18} aria-hidden />
    </button>
  );
}

/**
 * Light / Dark / System. `rail` is the compact version that sits at the foot of the sidebar; `icon`
 * is a single light/dark button, and `railIcon` is that button for the folded sidebar.
 */
export function ThemeToggle({ variant = "default" }: { variant?: "default" | "rail" | "icon" | "railIcon" }) {
  const theme = useSyncExternalStore(subscribe, read, () => "system" as Theme);
  if (variant === "icon") return <IconToggle />;
  if (variant === "railIcon") return <IconToggle rail />;
  if (variant === "rail") {
    return (
      <div
        role="radiogroup"
        aria-label="Appearance"
        className="grid grid-cols-3 rounded-full bg-black/10 p-0.5 text-xs dark:bg-white/5"
      >
        {(["light", "dark", "system"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={theme === t}
            onClick={() => choose(t)}
            className="aria-checked:bg-tab min-h-8 rounded-full capitalize aria-checked:font-semibold aria-checked:shadow-sm"
          >
            {t}
          </button>
        ))}
      </div>
    );
  }
  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      // Each option is as wide as its word and they share the row; if they ever can't fit, they wrap.
      className="border-line bg-surface flex w-full max-w-sm flex-wrap rounded-3xl border p-1 text-sm"
    >
      {(["light", "dark", "system"] as const).map((t) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={theme === t}
          onClick={() => choose(t)}
          className={`min-h-9 flex-auto rounded-full px-3 py-1.5 capitalize ${theme === t ? "bg-primary text-primary-ink" : "text-muted"}`}
        >
          {t}
        </button>
      ))}
    </div>
  );
}
