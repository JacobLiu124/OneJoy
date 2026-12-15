"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState } from "react";
import { chapterLabel, chapterUrl, splitQuoted } from "@/lib/quotes";

// YouVersion's card colours (its --yv-card: gray-2 light, gray-45 dark), so the pop-up and the
// Read More strip under the card read as one box. The card itself can't hold our button: it's sealed
// in a Shadow DOM with no slot for one.
const CARD = "bg-[#fcfafa] border-[#edebeb] dark:bg-[#232121] dark:border-[#353333]";
const CARD_BUTTON =
  "bg-[#edebeb] text-[#121212] hover:bg-[#dddbdb] dark:bg-[#353333] dark:text-[#fcfafa] dark:hover:bg-[#474545]";

// YouVersion's package only loads once someone opens a quote.
const PassageCard = dynamic(() => import("@/components/PassageCard"), {
  ssr: false,
  loading: () => <span className="text-muted block p-4 text-sm">Opening…</span>,
});

// A quote is a button, and a line may break on either side of one. These keep the brackets and commas
// touching it on the same line.
const OPENS = /[(["\u2018\u201c]+$/;
const CLOSES = /^[)\]"\u2019\u201d.,;:!?]+/;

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
        {parts.map((part, i) => {
          if (!("id" in part)) {
            const afterQuote = i > 0 && "id" in parts[i - 1];
            const beforeQuote = i < parts.length - 1;
            const rest = afterQuote ? part.text.replace(CLOSES, "") : part.text;
            return <span key={i}>{beforeQuote ? rest.replace(OPENS, "") : rest}</span>;
          }
          const [before, after] = [parts[i - 1], parts[i + 1]];
          const closes = (after && "text" in after && after.text.match(CLOSES)?.[0]) || "";
          const opens =
            (before &&
              "text" in before &&
              (i > 1 ? before.text.replace(CLOSES, "") : before.text).match(OPENS)?.[0]) ||
            "";
          return (
            <span key={i} className="whitespace-nowrap">
              {opens}
              <button
                type="button"
                data-quote
                aria-haspopup="dialog"
                aria-expanded={open?.index === i}
                aria-controls={open?.index === i ? popupId : undefined}
                onClick={(e) => toggle(i, part.id, part.label, e.currentTarget)}
                className="decoration-sun-500 hover:bg-sun-100 focus-visible:outline-accent dark:hover:bg-sun-800/40 rounded-sm font-semibold whitespace-normal underline decoration-[0.1875rem] underline-offset-[0.1875rem]"
              >
                {part.label}
              </button>
              {closes}
            </span>
          );
        })}
      </p>
      {open && (
        <div
          ref={popupRef}
          id={popupId}
          role="dialog"
          aria-label={open.label}
          style={{ left: open.left, top: open.top }}
          className={`${CARD} absolute z-30 w-[min(24rem,100%)] overflow-hidden rounded-2xl border shadow-lg`}
        >
          <PassageCard key={open.id} id={open.id} />
          <div className="-mt-2 flex justify-end px-6 pb-5">
            <a
              href={chapterUrl(open.id)}
              target="_blank"
              rel="noopener noreferrer"
              className={`${CARD_BUTTON} focus-visible:outline-accent inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-xs font-bold tracking-wide transition`}
            >
              Read More
              <span className="sr-only">: {chapterLabel(open.id)} on YouVersion (opens in a new tab)</span>
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
