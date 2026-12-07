"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState } from "react";
import { LinkButton } from "@/components/ui";
import { chapterLabel, chapterUrl, splitQuoted } from "@/lib/quotes";

// YouVersion's package only loads once someone opens a quote.
const PassageCard = dynamic(() => import("@/components/PassageCard"), {
  ssr: false,
  loading: () => <span className="text-muted block p-4 text-sm">Opening…</span>,
});

type Open = { index: number; id: string; label: string; left: number; top: number };

/** A post's text with its @ quotes as buttons that open the passage in a pop-up (#2). */
export function QuotedText({ text, className }: { text: string; className?: string }) {
  const parts = splitQuoted(text);
  const [open, setOpen] = useState<Open | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const baseId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    const onDown = (e: PointerEvent) => {
      const path = e.composedPath();
      const onQuote = path.some((t) => t instanceof HTMLElement && t.dataset.quote !== undefined);
      if (!onQuote && !path.includes(popupRef.current as EventTarget)) setOpen(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  function toggle(index: number, id: string, label: string, button: HTMLButtonElement) {
    if (open?.index === index) return setOpen(null);
    const box = boxRef.current!.getBoundingClientRect();
    const at = button.getBoundingClientRect();
    // Under the quote, slid left as needed so the card stays inside the post.
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const width = Math.min(24 * rem, box.width);
    const left = Math.max(0, Math.min(at.left - box.left, box.width - width));
    setOpen({ index, id, label, left, top: at.bottom - box.top + 6 });
  }

  const popupId = `${baseId}-passage`;
  return (
    <div ref={boxRef} className="relative">
      <p className={className}>
        {parts.map((part, i) =>
          "id" in part ? (
            <button
              key={i}
              type="button"
              data-quote
              aria-haspopup="dialog"
              aria-expanded={open?.index === i}
              aria-controls={open?.index === i ? popupId : undefined}
              onClick={(e) => toggle(i, part.id, part.label, e.currentTarget)}
              className="decoration-sun-500 hover:bg-sun-100 focus-visible:outline-accent dark:hover:bg-sun-800/40 rounded-sm font-semibold underline decoration-[0.1875rem] underline-offset-[0.1875rem]"
            >
              {part.label}
            </button>
          ) : (
            <span key={i}>{part.text}</span>
          ),
        )}
      </p>
      {open && (
        <div
          ref={popupRef}
          id={popupId}
          role="dialog"
          aria-label={open.label}
          style={{ left: open.left, top: open.top }}
          className="border-line bg-surface absolute z-30 w-[min(24rem,100%)] overflow-hidden rounded-xl border shadow-lg"
        >
          <PassageCard key={open.id} id={open.id} />
          <div className="border-line flex justify-end border-t p-2">
            <LinkButton
              href={chapterUrl(open.id)}
              target="_blank"
              rel="noopener noreferrer"
              variant="secondary"
              className="min-h-9 px-4"
            >
              Read More
              <span className="sr-only">: {chapterLabel(open.id)} on YouVersion (opens in a new tab)</span>
              <span aria-hidden="true">↗</span>
            </LinkButton>
          </div>
        </div>
      )}
    </div>
  );
}
