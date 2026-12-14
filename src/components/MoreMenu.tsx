"use client";

import { Ellipsis } from "lucide-react";
import type { ToggleEvent } from "react";

export type MenuItem = { label: string; onClick: () => void; danger?: boolean };

const EDGE = 8;
/** Near the left of a small screen the list would hang off the edge, so it's nudged back on. */
function keepOnScreen(e: ToggleEvent<HTMLDetailsElement>) {
  const list = e.currentTarget.querySelector("ul")!;
  list.style.translate = "";
  const { left } = list.getBoundingClientRect();
  if (e.currentTarget.open && left < EDGE) list.style.translate = `${EDGE - left}px`;
}

/** The quiet "…" beside something, with what you can do about it. */
export function MoreMenu({
  label = "More actions",
  items,
  disabled,
}: {
  label?: string;
  items: MenuItem[];
  disabled?: boolean;
}) {
  return (
    <details
      name="more-menu" // opening one closes any other
      onToggle={keepOnScreen}
      className="relative [&_summary::-webkit-details-marker]:hidden"
    >
      <summary
        className="text-muted hover:bg-surface-2 hover:text-ink -my-2 grid size-11 cursor-pointer list-none place-items-center rounded-full"
        aria-label={label}
      >
        <Ellipsis size={18} aria-hidden />
      </summary>
      <ul className="border-line bg-surface absolute right-0 z-10 mt-1 w-56 max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl border py-1 shadow-lg">
        {items.map((it) => (
          <li key={it.label}>
            <button
              type="button"
              disabled={disabled}
              onClick={(e) => {
                (e.currentTarget.closest("details") as HTMLDetailsElement).open = false;
                it.onClick();
              }}
              className={`hover:bg-surface-2 block w-full px-4 py-2 text-left text-sm wrap-anywhere ${it.danger ? "text-danger" : ""}`}
            >
              {it.label}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
