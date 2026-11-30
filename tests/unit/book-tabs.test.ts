import { describe, expect, test } from "vitest";
import { BOOKS, bookTab } from "@/lib/books";
import { shelfWindow } from "@/lib/shelf";

describe("bookTab", () => {
  test("uses the standard three-character book codes", () => {
    expect(bookTab("Genesis")).toBe("GEN");
    expect(bookTab("Mark")).toBe("MRK");
    expect(bookTab("John")).toBe("JHN");
    expect(bookTab("1 John")).toBe("1JN");
    expect(bookTab("Song of Solomon")).toBe("SNG");
    expect(bookTab("Revelation")).toBe("REV");
  });
  test("every book has a distinct code", () => {
    const codes = BOOKS.map((b) => bookTab(b.name));
    expect(new Set(codes).size).toBe(66);
    expect(codes.every((c) => /^[1-3]?[A-Z]{2,3}$/.test(c))).toBe(true);
  });
  test("unknown names fall back to their first three letters", () => {
    expect(bookTab("Tobit")).toBe("TOB");
  });
});

describe("shelfWindow", () => {
  const books = ["Mark", "Luke", "John", "Acts", "Romans", "Galatians"].map((book) => ({ book }));
  test("shows the current book with two either side", () => {
    expect(shelfWindow(books, "John").map((b) => b.book)).toEqual(["Mark", "Luke", "John", "Acts", "Romans"]);
  });
  test("slides to stay full at the ends", () => {
    expect(shelfWindow(books, "Mark").map((b) => b.book)).toEqual(["Mark", "Luke", "John", "Acts", "Romans"]);
    expect(shelfWindow(books, "Galatians").map((b) => b.book)).toEqual([
      "Luke",
      "John",
      "Acts",
      "Romans",
      "Galatians",
    ]);
  });
  test("with no current book, starts from the beginning", () => {
    expect(shelfWindow(books, null)).toHaveLength(5);
    expect(shelfWindow(books, null)[0].book).toBe("Mark");
  });
});
