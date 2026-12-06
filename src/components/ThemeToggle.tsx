"use client";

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

/** Light / Dark / System. `rail` is the compact version that sits at the foot of the sidebar. */
export function ThemeToggle({ variant = "default" }: { variant?: "default" | "rail" }) {
  const theme = useSyncExternalStore(subscribe, read, () => "system" as Theme);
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
      className="border-line bg-surface grid w-full max-w-sm grid-cols-3 rounded-full border p-1 text-sm"
    >
      {(["light", "dark", "system"] as const).map((t) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={theme === t}
          onClick={() => choose(t)}
          className={`min-h-9 min-w-0 rounded-full px-2 py-1.5 capitalize ${theme === t ? "bg-primary text-primary-ink" : "text-muted"}`}
        >
          {t}
        </button>
      ))}
    </div>
  );
}
