/** A row of `bible_books`: the 66 books in canon order with their testament and section. */
export type BookRow = {
  position: number;
  name: string;
  chapters: number;
  testament: "old" | "new";
  section: string;
};
export type ChapterRead = { book: string; chapter: number; read_at: string };

export type ShelfStatus = "done" | "in_progress" | "unstarted";
export type ShelfBook = {
  book: string;
  chapters: number;
  read: number;
  readChapters: number[];
  status: ShelfStatus;
  section: string;
  testament: "old" | "new";
};
export type ShelfSection = { name: string; books: ShelfBook[] };
export type Shelf = {
  books: ShelfBook[];
  old: ShelfSection[];
  new: ShelfSection[];
  booksDone: number;
  chaptersRead: number;
  totalChapters: number;
  /** The book you marked most recently, if any. */
  current: string | null;
};

function sections(books: ShelfBook[]): ShelfSection[] {
  const out: ShelfSection[] = [];
  for (const b of books) {
    const last = out[out.length - 1];
    if (last?.name === b.section) last.books.push(b);
    else out.push({ name: b.section, books: [b] });
  }
  return out;
}

/**
 * Your shelf, from the chapters you've marked as read: a book is done when every chapter is marked,
 * in progress when some are, unstarted otherwise. Split into Old and New Testament, by section.
 */
export function buildShelf(bookRows: BookRow[], read: ChapterRead[]): Shelf {
  const byBook = new Map<string, Set<number>>();
  let latest: ChapterRead | null = null;
  for (const r of read) {
    const set = byBook.get(r.book) ?? new Set<number>();
    set.add(r.chapter);
    byBook.set(r.book, set);
    if (!latest || r.read_at > latest.read_at) latest = r;
  }

  const books = [...bookRows]
    .sort((a, b) => a.position - b.position)
    .map((row): ShelfBook => {
      const chapters = [...(byBook.get(row.name) ?? [])].filter((c) => c >= 1 && c <= row.chapters);
      chapters.sort((a, b) => a - b);
      const status: ShelfStatus =
        chapters.length === 0 ? "unstarted" : chapters.length >= row.chapters ? "done" : "in_progress";
      return {
        book: row.name,
        chapters: row.chapters,
        read: chapters.length,
        readChapters: chapters,
        status,
        section: row.section,
        testament: row.testament,
      };
    });

  return {
    books,
    old: sections(books.filter((b) => b.testament === "old")),
    new: sections(books.filter((b) => b.testament === "new")),
    booksDone: books.filter((b) => b.status === "done").length,
    chaptersRead: books.reduce((n, b) => n + b.read, 0),
    totalChapters: books.reduce((n, b) => n + b.chapters, 0),
    current: latest?.book ?? null,
  };
}

const n = (x: number) => x.toLocaleString("en-US");

/** Share of the Bible read, as a whole percent; anything above zero shows at least "<1%". */
export function percentRead(shelf: Shelf): string {
  if (shelf.chaptersRead === 0 || shelf.totalChapters === 0) return "0%";
  const pct = Math.round((shelf.chaptersRead / shelf.totalChapters) * 100);
  return pct === 0 ? "<1%" : `${pct}%`;
}

/** The small text after the big chapter count on Your Bible: "of 1,189 chapters read · 12% · 7 of 66 books done". */
export function shelfSummary(shelf: Shelf): string {
  const total = shelf.books.length;
  return `of ${n(shelf.totalChapters)} chapters read · ${percentRead(shelf)} · ${n(shelf.booksDone)} of ${n(
    total,
  )} ${total === 1 ? "book" : "books"} done`;
}

/** A run of `size` books around the current one (two either side), sliding to stay full at the ends. */
export function shelfWindow<T extends { book: string }>(books: T[], current: string | null, size = 5): T[] {
  const at = Math.max(
    0,
    books.findIndex((b) => b.book === current),
  );
  const start = Math.min(Math.max(0, at - Math.floor(size / 2)), Math.max(0, books.length - size));
  return books.slice(start, start + size);
}

/**
 * Books you've started but not finished, the nearest to done first (by share of chapters read).
 * Ties go to the book with more chapters read, then to canon order.
 */
export function closestToFinishing(shelf: Shelf, limit = 4): ShelfBook[] {
  const order = new Map(shelf.books.map((b, i) => [b.book, i]));
  return shelf.books
    .filter((b) => b.status === "in_progress")
    .sort(
      (a, b) =>
        b.read / b.chapters - a.read / a.chapters ||
        b.read - a.read ||
        (order.get(a.book) ?? 0) - (order.get(b.book) ?? 0),
    )
    .slice(0, limit);
}
