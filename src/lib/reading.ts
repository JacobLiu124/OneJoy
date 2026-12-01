import { BOOKS, bookTab, chapterLabel } from "@/lib/books";
import type { Shelf } from "@/lib/shelf";

const key = (s: string) => s.toLowerCase().replace(/[\s.]+/g, "");

// Book names, their three-letter codes, and the short forms people type.
const LOOKUP = new Map<string, string>();
for (const b of BOOKS) {
  LOOKUP.set(key(b.name), b.name);
  LOOKUP.set(key(bookTab(b.name)), b.name);
}
for (const [alias, name] of Object.entries({
  jn: "John",
  ps: "Psalms",
  psalm: "Psalms",
  songofsongs: "Song of Solomon",
  song: "Song of Solomon",
  gen: "Genesis",
  ex: "Exodus",
  rom: "Romans",
  matt: "Matthew",
  mt: "Matthew",
  mk: "Mark",
  lk: "Luke",
  phil: "Philippians",
  heb: "Hebrews",
  rev: "Revelation",
})) {
  LOOKUP.set(alias, name);
}

/**
 * What a reading like "John 10", "Ps 23" or "Romans 3-4" covers, so it can be ticked on Your Bible.
 * Verses are ignored ("John 3:16" is John 3). A range past the end of a book stops at its last
 * chapter. Anything that isn't a chapter of the 66 books (another book, a made-up chapter) is null.
 */
export function parseReading(text: string): { book: string; chapters: number[] } | null {
  const m = text.trim().match(/^(.+?)\s*(\d+)(?:\s*[-–]\s*(\d+))?(?::[\d\s,–-]*)?$/);
  if (!m) return null;
  const book = LOOKUP.get(key(m[1]));
  const info = BOOKS.find((b) => b.name === book);
  if (!book || !info) return null;
  const from = Number(m[2]);
  const to = Math.min(m[3] ? Number(m[3]) : from, info.chapters);
  if (from < 1 || from > info.chapters || to < from) return null;
  return { book, chapters: Array.from({ length: to - from + 1 }, (_, i) => from + i) };
}

/**
 * The chapter you'd likely read next: the next unread chapter of the book you marked most recently,
 * or the next book's first chapter once that one is finished. Null with nothing marked, or after
 * Revelation.
 */
export function nextReading(shelf: Shelf): string | null {
  const at = shelf.books.findIndex((b) => b.book === shelf.current);
  if (at < 0) return null;
  const book = shelf.books[at];
  const read = new Set(book.readChapters);
  // Carry on after the furthest chapter read; earlier gaps come once you reach the end.
  const furthest = Math.max(0, ...book.readChapters);
  for (let i = 1; i <= book.chapters; i++) {
    const c = ((furthest + i - 1) % book.chapters) + 1;
    if (!read.has(c)) return chapterLabel(book.book, c);
  }
  const next = shelf.books[at + 1];
  return next ? chapterLabel(next.book, 1) : null;
}
