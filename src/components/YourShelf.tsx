"use client";

import { X } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { setChaptersReadAction } from "@/app/(app)/bible/actions";
import { Button, FormError } from "@/components/ui";
import { DOERS_OF_THE_WORD } from "@/lib/scripture";
import type { Shelf, ShelfBook, ShelfSection, ShelfStatus } from "@/lib/shelf";

const SPINE: Record<ShelfStatus, string> = {
  done: "bg-done text-done-ink",
  in_progress: "bg-sun-500 text-mark-ink",
  unstarted: "bg-surface-2 text-muted shadow-[inset_0_0_0_1px_var(--line)]",
};
const SAY: Record<ShelfStatus, string> = { done: "done", in_progress: "in progress", unstarted: "unstarted" };

// Taller spines for longer books: 6rem for a one-chapter letter, up to about 12rem for Psalms. In rem,
// so the spines grow with the text size and the book names still fit.
const spineHeight = (chapters: number) => `${(6 + Math.min(chapters, 66) * (5.875 / 66)).toFixed(3)}rem`;

type Change = { book: string; chapters: number[]; isRead: boolean };

/** The 66 books as two shelves, Old and New Testament. Pick a book to mark the chapters you've read. */
export function YourShelf({ shelf, readOnly }: { shelf: Shelf; readOnly: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [, startTransition] = useTransition();
  // Chapters change on screen straight away; the server's answer replaces them when it arrives.
  const [books, change] = useOptimistic(shelf.books, (current, c: Change) =>
    current.map((b) => {
      if (b.book !== c.book) return b;
      const set = new Set(b.readChapters);
      for (const ch of c.chapters) {
        if (c.isRead) set.add(ch);
        else set.delete(ch);
      }
      const readChapters = [...set].sort((x, y) => x - y);
      const status: ShelfStatus =
        readChapters.length === 0 ? "unstarted" : readChapters.length >= b.chapters ? "done" : "in_progress";
      return { ...b, readChapters, read: readChapters.length, status };
    }),
  );
  const byName = new Map(books.map((b) => [b.book, b]));
  const live = (sections: ShelfSection[]) =>
    sections.map((s) => ({ ...s, books: s.books.map((b) => byName.get(b.book) ?? b) }));

  function save(c: Change) {
    setError(undefined);
    startTransition(async () => {
      change(c);
      const result = await setChaptersReadAction(c.book, c.chapters, c.isRead);
      if (result?.error) setError(result.error);
    });
  }

  const openBook = open ? byName.get(open) : undefined;
  return (
    <div className="grid gap-10">
      <Legend />
      {(["old", "new"] as const).map((t) => {
        const sections = live(t === "old" ? shelf.old : shelf.new);
        const inThis = openBook?.testament === t;
        return (
          <section key={t} aria-labelledby={`shelf-${t}`} className="min-w-0">
            <h3 id={`shelf-${t}`} className="font-display mb-4 text-2xl">
              {t === "old" ? "Old Testament" : "New Testament"}
            </h3>
            <div className="flex flex-wrap items-end gap-x-6 gap-y-8">
              {sections.map((s) => (
                // A shelf wider than the screen (a phone, or large text) scrolls along inside its row.
                <div key={s.name} className="max-w-full min-w-0 overflow-x-auto pt-2">
                  <ul className="border-ink/80 flex w-max items-end gap-[3px] border-b-4 px-1 dark:border-white/30">
                    {s.books.map((b) => (
                      <li key={b.book}>
                        <Spine
                          book={b}
                          open={open === b.book}
                          onOpen={() => setOpen(open === b.book ? null : b.book)}
                        />
                      </li>
                    ))}
                  </ul>
                  <p className="text-muted mt-1.5 text-center font-mono text-[0.625rem] font-semibold tracking-widest uppercase">
                    {s.name}
                  </p>
                </div>
              ))}
            </div>
            {inThis && openBook && (
              <ChapterPicker
                book={openBook}
                readOnly={readOnly}
                error={error}
                onClose={() => setOpen(null)}
                onChange={save}
              />
            )}
          </section>
        );
      })}
    </div>
  );
}

function Spine({ book, open, onOpen }: { book: ShelfBook; open: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-expanded={open}
      className={`flex w-7 items-end justify-center rounded-t-[4px] pb-2 transition-transform hover:-translate-y-1 aria-expanded:-translate-y-2 aria-expanded:shadow-[0_0_0_3px_var(--accent)] ${SPINE[book.status]}`}
      style={{ height: spineHeight(book.chapters) }}
    >
      <span
        aria-hidden
        className="rotate-180 text-[0.6875rem] font-semibold whitespace-nowrap [writing-mode:vertical-rl]"
      >
        {book.book}
      </span>
      <span className="sr-only">
        {book.book}, {SAY[book.status]}, {book.read} of {book.chapters} chapters read
      </span>
    </button>
  );
}

function ChapterPicker({
  book,
  readOnly,
  error,
  onClose,
  onChange,
}: {
  book: ShelfBook;
  readOnly: boolean;
  error?: string;
  onClose: () => void;
  onChange: (c: Change) => void;
}) {
  const read = new Set(book.readChapters);
  const all = Array.from({ length: book.chapters }, (_, i) => i + 1);
  return (
    <div
      role="group"
      aria-label={`${book.book} chapters`}
      className="border-line bg-surface relative mt-6 grid gap-4 rounded-2xl border p-5 shadow-[0_0_0_4px_var(--wash)]"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={`Close ${book.book}`}
        className="text-muted hover:bg-wash hover:text-ink absolute top-3 right-3 grid size-10 place-items-center rounded-lg"
      >
        <X size={20} aria-hidden />
      </button>
      <div className="pr-12">
        <h4 className="font-display text-3xl">{book.book}</h4>
        <p className="text-muted mt-1 text-sm">
          {book.read} of {book.chapters} {book.chapters === 1 ? "chapter" : "chapters"} read. Tap a chapter to
          mark it.
        </p>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {all.map((c) => {
          const on = read.has(c);
          return (
            <li key={c}>
              <button
                type="button"
                aria-pressed={on}
                disabled={readOnly}
                onClick={() => onChange({ book: book.book, chapters: [c], isRead: !on })}
                className="border-line hover:border-sun-300 hover:bg-wash aria-pressed:bg-sun-500 aria-pressed:text-mark-ink min-h-10 min-w-10 rounded-lg border font-mono text-sm tabular-nums disabled:opacity-60 aria-pressed:border-transparent"
              >
                {c}
              </button>
            </li>
          );
        })}
      </ul>
      {book.status === "done" && <ReadAgain book={book.book} />}
      <FormError message={error} />
      <div className="flex flex-wrap gap-2">
        {book.status === "done" ? (
          // Finished: start the book over. Every chapter goes back to unread.
          <Button
            type="button"
            disabled={readOnly}
            onClick={() => onChange({ book: book.book, chapters: book.readChapters, isRead: false })}
          >
            Read again
          </Button>
        ) : (
          <>
            <Button
              type="button"
              disabled={readOnly}
              onClick={() =>
                onChange({ book: book.book, chapters: all.filter((c) => !read.has(c)), isRead: true })
              }
            >
              Mark all read
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={readOnly || book.read === 0}
              onClick={() => onChange({ book: book.book, chapters: book.readChapters, isRead: false })}
            >
              Clear
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/** On a finished book: James 1:22–25, as encouragement to come back to it. */
function ReadAgain({ book }: { book: string }) {
  const p = DOERS_OF_THE_WORD;
  return (
    <figure className="border-sun-300 bg-wash grid gap-2 rounded-xl border p-4">
      <p className="text-sm font-semibold">
        You&apos;ve read all of {book}. Press Read again to start it over.
      </p>
      <blockquote className="font-scripture text-[0.9375rem] leading-relaxed">
        {p.verses.map((v) => (
          <span key={v.n}>
            <sup className="text-muted mr-0.5 font-mono text-[0.625rem]">{v.n}</sup>
            {v.text}{" "}
          </span>
        ))}
      </blockquote>
      <figcaption className="text-muted font-mono text-[0.6875rem]">
        {p.reference} · {p.translation}
      </figcaption>
    </figure>
  );
}

function Legend() {
  return (
    <ul className="text-muted flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label="Colour key">
      <li className="flex items-center gap-2">
        <span aria-hidden className="bg-done size-3 rounded-sm" /> Done
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className="bg-sun-500 size-3 rounded-sm" /> In progress
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className="bg-surface-2 size-3 rounded-sm shadow-[inset_0_0_0_1px_var(--line)]" />{" "}
        Unstarted
      </li>
    </ul>
  );
}
