import { describe, expect, test } from "vitest";
import { BOOKS } from "@/lib/books";
import { nextReading, parseReading } from "@/lib/reading";
import { type BookRow, buildShelf } from "@/lib/shelf";

describe("parseReading", () => {
  test.each([
    ["John 10", "John", [10]],
    ["john 10", "John", [10]],
    ["Jn 10", "John", [10]],
    ["Psalm 23", "Psalms", [23]],
    ["Ps 23", "Psalms", [23]],
    ["Psalms 23", "Psalms", [23]],
    ["Romans 3-4", "Romans", [3, 4]],
    ["Romans 3–4", "Romans", [3, 4]],
    ["Romans 15-20", "Romans", [15, 16]],
    ["1 John 2", "1 John", [2]],
    ["1john 2", "1 John", [2]],
    ["Song of Songs 2", "Song of Solomon", [2]],
    ["John 3:16", "John", [3]],
    ["Jude 1", "Jude", [1]],
    ["  Genesis   1  ", "Genesis", [1]],
  ])("%s", (text, book, chapters) => {
    expect(parseReading(text)).toEqual({ book, chapters });
  });

  test.each(["John 25", "Jude 2", "Mere Christianity ch. 3", "", "John", "Romans 4-3"])(
    "%s is not a chapter of the Bible",
    (text) => {
      expect(parseReading(text)).toBeNull();
    },
  );
});

const rows: BookRow[] = BOOKS.map((b, i) => ({
  position: i + 1,
  name: b.name,
  chapters: b.chapters,
  testament: i < 39 ? "old" : "new",
  section: "Any",
}));
const marks = (book: string, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({
    book,
    chapter: from + i,
    read_at: "2026-11-01T00:00:00Z",
  }));

describe("nextReading", () => {
  test("nothing marked: no suggestion", () => {
    expect(nextReading(buildShelf(rows, []))).toBeNull();
  });
  test("the next unread chapter of the book you marked last", () => {
    expect(nextReading(buildShelf(rows, marks("John", 1, 9)))).toBe("John 10");
  });
  test("the chapter after the furthest one you've read", () => {
    expect(nextReading(buildShelf(rows, marks("John", 3, 3)))).toBe("John 4");
  });
  test("gaps earlier in the book come after reaching its end", () => {
    expect(nextReading(buildShelf(rows, [...marks("John", 1, 4), ...marks("John", 6, 21)]))).toBe("John 5");
  });
  test("a finished book moves on to the next book", () => {
    expect(nextReading(buildShelf(rows, marks("John", 1, 21)))).toBe("Acts 1");
  });
  test("Psalms reads as Psalm", () => {
    expect(nextReading(buildShelf(rows, marks("Psalms", 1, 22)))).toBe("Psalm 23");
  });
  test("finishing Revelation leaves nothing to suggest", () => {
    expect(nextReading(buildShelf(rows, marks("Revelation", 1, 22)))).toBeNull();
  });
});
