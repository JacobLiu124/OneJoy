"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { QuotedText } from "@/components/QuotedText";
import { leadOf } from "@/lib/debates";
import { countWords } from "@/lib/words";

/** A point or closing statement. A long one opens with its first paragraphs, with the rest a click away. */
export function PointText({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const lead = leadOf(text);
  const shown = lead && !open ? lead : text;
  return (
    <>
      <div className="max-w-[68ch] space-y-[0.85em] text-[1.0625rem] leading-relaxed wrap-anywhere">
        {shown
          .split(/\n\s*\n/)
          .filter((p) => p.trim())
          .map((paragraph, i) => (
            <QuotedText key={i} text={paragraph.trim()} className="whitespace-pre-wrap" />
          ))}
      </div>
      {lead && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="text-accent inline-flex min-h-11 items-center gap-1.5 text-left text-sm font-semibold hover:underline"
        >
          <ChevronDown size={16} aria-hidden className={open ? "rotate-180" : undefined} />
          {open ? "Show less" : `Read the whole point (${countWords(text)} words)`}
        </button>
      )}
    </>
  );
}
