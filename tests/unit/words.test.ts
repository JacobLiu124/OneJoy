import { expect, test } from "vitest";
import { countWords } from "@/lib/words";

test("counts what's left between spaces, like word_count in the database", () => {
  expect(countWords("  one\n two three ")).toBe(3);
  expect(countWords("one\u00a0two")).toBe(2);
  expect(countWords("   ")).toBe(0);
  expect(countWords("")).toBe(0);
});
