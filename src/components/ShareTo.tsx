"use client";

import { Check, ChevronDown, Globe, Lock, Users } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { GroupOption } from "@/lib/types";

export type ShareGroup = GroupOption & { private: boolean };

/**
 * "Share to": a button naming the chosen streams that opens a list of tick boxes, the Global thread
 * first, then your groups (private ones marked with a lock). Each ticked stream is sent as a hidden
 * `destination` field. The Global thread is greyed out once you've shared there today.
 */
export function ShareTo({
  groups,
  defaults,
  globalUsed,
}: {
  groups: ShareGroup[];
  defaults: string[];
  globalUsed: boolean;
}) {
  const [picked, setChosen] = useState<string[]>(() =>
    defaults.filter((d) => d === "global" || groups.some((g) => g.id === d)),
  );
  // Once you've shared globally today, Global can't be sent, even if it was ticked before.
  const chosen = globalUsed ? picked.filter((d) => d !== "global") : picked;
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const options = [
    { id: "global", name: "Global thread", private: false },
    ...groups.map((g) => ({ id: g.id, name: g.name, private: g.private })),
  ];
  const names = options.filter((o) => chosen.includes(o.id)).map((o) => o.name);
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  return (
    <div ref={box} className="relative min-w-0">
      {chosen.map((d) => (
        <input key={d} type="hidden" name="destination" value={d} />
      ))}
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        className="border-line bg-surface-2 text-ink focus-visible:ring-soft flex min-h-12 w-full items-center gap-2 rounded-xl border px-3 text-left text-base transition focus-visible:ring-4 focus-visible:outline-none"
      >
        <span className="min-w-0 flex-1 truncate">
          {names.length ? names.join(", ") : "Choose where to share"}
        </span>
        <ChevronDown
          size={18}
          aria-hidden
          className={`text-muted shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <fieldset
          id={listId}
          className="border-line bg-surface absolute inset-x-0 top-full z-20 mt-2 grid gap-0.5 rounded-xl border p-1.5 shadow-lg"
        >
          <legend className="sr-only">Share to</legend>
          {options.map((o) => {
            const disabled = o.id === "global" && globalUsed;
            const Icon = o.id === "global" ? Globe : o.private ? Lock : Users;
            return (
              <label
                key={o.id}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-2.5 text-sm ${
                  disabled ? "text-muted cursor-not-allowed" : "hover:bg-wash cursor-pointer"
                }`}
              >
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={chosen.includes(o.id)}
                  disabled={disabled}
                  onChange={() => toggle(o.id)}
                />
                <span
                  aria-hidden
                  className="border-line peer-checked:bg-sun-500 peer-checked:text-mark-ink peer-focus-visible:ring-soft grid size-5 shrink-0 place-items-center rounded-md border text-transparent peer-checked:border-transparent peer-focus-visible:ring-4"
                >
                  <Check size={14} strokeWidth={3} />
                </span>
                <Icon size={15} aria-hidden className="text-muted shrink-0" />
                <span className="min-w-0 flex-1 truncate font-medium">
                  {o.name}
                  {o.private && <span className="sr-only"> (private)</span>}
                </span>
                {disabled && <span className="text-xs">You&apos;ve shared globally today</span>}
              </label>
            );
          })}
        </fieldset>
      )}
    </div>
  );
}
