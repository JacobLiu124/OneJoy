"use client";

import { ChevronsLeft, ChevronsRight } from "lucide-react";
import { useSyncExternalStore } from "react";
import {
  RAIL_KEY,
  TEXT_SIZE_KEY,
  TEXT_SIZES,
  type TextSize,
  readTextSize,
  stepTextSize,
} from "@/lib/display";

// Both settings live on <html> (data-text, data-rail), set before first paint by the root layout's
// script and changed here. One store keeps every control on the page in step.
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
const notify = () => listeners.forEach((l) => l());

const readSize = (): TextSize => readTextSize(document.documentElement.dataset.text ?? null);
const readCollapsed = () => document.documentElement.dataset.rail === "collapsed";

function setSize(size: TextSize) {
  const d = document.documentElement;
  try {
    if (size === 100) localStorage.removeItem(TEXT_SIZE_KEY);
    else localStorage.setItem(TEXT_SIZE_KEY, String(size));
  } catch {}
  if (size === 100) delete d.dataset.text;
  else d.dataset.text = String(size);
  notify();
}

function setCollapsed(collapsed: boolean) {
  const d = document.documentElement;
  try {
    if (collapsed) localStorage.setItem(RAIL_KEY, "collapsed");
    else localStorage.removeItem(RAIL_KEY);
  } catch {}
  if (collapsed) d.dataset.rail = "collapsed";
  else delete d.dataset.rail;
  notify();
}

const useSize = () => useSyncExternalStore(subscribe, readSize, () => 100 as TextSize);
const useCollapsed = () => useSyncExternalStore(subscribe, readCollapsed, () => false);

/** The arrow at the foot of the sidebar: shrink it to its thumb-index tabs, or open it again. */
export function RailCollapse() {
  const collapsed = useCollapsed();
  const Icon = collapsed ? ChevronsRight : ChevronsLeft;
  return (
    <button
      type="button"
      aria-expanded={!collapsed}
      aria-controls="app-sidebar"
      onClick={() => setCollapsed(!collapsed)}
      title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      className="hover:bg-rail-hover rail-collapsed:justify-center flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm transition-colors"
    >
      <Icon size={18} aria-hidden />
      <span className="rail-collapsed:sr-only">{collapsed ? "Expand sidebar" : "Collapse sidebar"}</span>
    </button>
  );
}

/** A− A A+ in the sidebar: smaller, reset, larger. Folded, it stacks A− over A+ and drops the reset. */
export function TextSizeRail() {
  const size = useSize();
  const btn =
    "min-h-8 rounded-full font-semibold disabled:opacity-40 hover:bg-black/5 dark:hover:bg-white/10";
  return (
    <div
      role="group"
      aria-label={`Text size, ${size}%`}
      className="rail-collapsed:grid-cols-1 rail-collapsed:rounded-2xl grid grid-cols-3 rounded-full bg-black/10 p-0.5 dark:bg-white/5"
    >
      <button
        type="button"
        aria-label="Smaller text"
        disabled={size === 100}
        onClick={() => setSize(stepTextSize(size, -1))}
        className={`${btn} text-[0.6875rem]`}
      >
        A−
      </button>
      <button
        type="button"
        aria-label="Normal text size"
        onClick={() => setSize(100)}
        className={`${btn} rail-collapsed:hidden text-sm ${size === 100 ? "bg-tab shadow-sm" : ""}`}
      >
        A
      </button>
      <button
        type="button"
        aria-label="Larger text"
        disabled={size === 150}
        onClick={() => setSize(stepTextSize(size, 1))}
        className={`${btn} text-lg`}
      >
        A+
      </button>
    </div>
  );
}

/** Settings: the four text sizes. */
export function TextSizeSetting() {
  const size = useSize();
  return (
    // Four across when there's room; two by two when there isn't (a phone at a large size).
    <div className="@container w-full max-w-sm">
      <div
        role="radiogroup"
        aria-label="Text size"
        className="border-line bg-surface grid grid-cols-2 rounded-3xl border p-1 text-sm @[18rem]:grid-cols-4 @[18rem]:rounded-full"
      >
        {TEXT_SIZES.map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={size === s}
            onClick={() => setSize(s)}
            className={`min-h-9 rounded-full px-2 py-1.5 tabular-nums ${size === s ? "bg-primary text-primary-ink" : "text-muted"}`}
          >
            {s}%
          </button>
        ))}
      </div>
    </div>
  );
}
