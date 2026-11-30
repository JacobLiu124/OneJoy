import { describe, expect, test } from "vitest";
import { type BookRow, buildShelf, closestToFinishing, percentRead, shelfSummary } from "@/lib/shelf";

const books: BookRow[] = [
  { position: 1, name: "Genesis", chapters: 50, testament: "old", section: "Law" },
  { position: 2, name: "Exodus", chapters: 40, testament: "old", section: "Law" },
  { position: 18, name: "Job", chapters: 42, testament: "old", section: "Poetry" },
  { position: 41, name: "Mark", chapters: 16, testament: "new", section: "Gospels" },
  { position: 43, name: "John", chapters: 21, testament: "new", section: "Gospels" },
];
const marks = (book: string, from: number, to: number, at = "2026-11-01T00:00:00Z") =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ book, chapter: from + i, read_at: at }));

describe("buildShelf", () => {
  test("books are done, in progress or unstarted by the chapters you've marked", () => {
    const s = buildShelf(books, [...marks("Mark", 1, 16), ...marks("John", 1, 3)]);
    const status = Object.fromEntries(s.books.map((b) => [b.book, b.status]));
    expect(status).toEqual({
      Genesis: "unstarted",
      Exodus: "unstarted",
      Job: "unstarted",
      Mark: "done",
      John: "in_progress",
    });
    expect(s.books.find((b) => b.book === "John")?.readChapters).toEqual([1, 2, 3]);
  });

  test("splits into Old and New Testament, grouped by section in canon order", () => {
    const s = buildShelf([...books].reverse(), []);
    expect(s.old.map((sec) => [sec.name, sec.books.map((b) => b.book)])).toEqual([
      ["Law", ["Genesis", "Exodus"]],
      ["Poetry", ["Job"]],
    ]);
    expect(s.new.map((sec) => sec.name)).toEqual(["Gospels"]);
  });

  test("counts books done and chapters read, ignoring duplicates", () => {
    const s = buildShelf(books, [...marks("Mark", 1, 16), ...marks("Mark", 1, 2), ...marks("John", 1, 1)]);
    expect(s.booksDone).toBe(1);
    expect(s.chaptersRead).toBe(17);
    expect(s.totalChapters).toBe(169);
  });

  test("the current book is the one you marked most recently", () => {
    const s = buildShelf(books, [
      ...marks("Genesis", 1, 1, "2026-11-01T00:00:00Z"),
      ...marks("John", 4, 4, "2026-11-20T00:00:00Z"),
    ]);
    expect(s.current).toBe("John");
    expect(buildShelf(books, []).current).toBeNull();
  });
});

describe("shelfSummary", () => {
  test("chapters, percent and books", () => {
    const s = buildShelf(books, marks("Mark", 1, 16));
    expect(shelfSummary(s)).toBe("of 169 chapters read · 9% · 1 of 5 books done");
  });
  test("an empty shelf reads 0%", () => {
    expect(shelfSummary(buildShelf(books, []))).toBe("of 169 chapters read · 0% · 0 of 5 books done");
  });
});

describe("percentRead", () => {
  test("a little reading never shows as 0%", () => {
    const big: BookRow[] = [
      { position: 1, name: "Genesis", chapters: 1189, testament: "old", section: "Law" },
    ];
    expect(percentRead(buildShelf(big, marks("Genesis", 1, 1)))).toBe("<1%");
  });
  test("rounds to a whole percent", () => {
    expect(percentRead(buildShelf(books, marks("Genesis", 1, 50)))).toBe("30%");
  });
});

describe("closestToFinishing", () => {
  const shelf = buildShelf(
    [...books, { position: 57, name: "Philemon", chapters: 1, testament: "new", section: "Paul's Epistles" }],
    [
      ...marks("Genesis", 1, 10), // 20%
      ...marks("Exodus", 1, 30), // 75%
      ...marks("Job", 1, 21), // 50%
      ...marks("Mark", 1, 16), // done
      ...marks("John", 1, 15), // 71%
    ],
  );

  test("in-progress books, the nearest to done first", () => {
    expect(closestToFinishing(shelf).map((b) => b.book)).toEqual(["Exodus", "John", "Job", "Genesis"]);
  });
  test("leaves out finished and unstarted books, and stops at the limit", () => {
    expect(closestToFinishing(shelf, 2).map((b) => b.book)).toEqual(["Exodus", "John"]);
  });
  test("ties go to the book with more chapters read, then canon order", () => {
    const tie = buildShelf(
      [
        { position: 1, name: "Genesis", chapters: 50, testament: "old", section: "Law" },
        { position: 2, name: "Exodus", chapters: 40, testament: "old", section: "Law" },
        { position: 3, name: "Leviticus", chapters: 40, testament: "old", section: "Law" },
      ],
      [...marks("Genesis", 1, 25), ...marks("Exodus", 1, 20), ...marks("Leviticus", 1, 20)],
    );
    expect(closestToFinishing(tie).map((b) => b.book)).toEqual(["Genesis", "Exodus", "Leviticus"]);
  });
});
