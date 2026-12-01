import { describe, expect, test } from "vitest";
import { TEXT_SIZES, readTextSize, stepTextSize } from "@/lib/display";

describe("text size", () => {
  test("four steps from 100% to 150%", () => {
    expect(TEXT_SIZES).toEqual([100, 115, 130, 150]);
  });
  test("A+ and A− move one step and stop at the ends", () => {
    expect(stepTextSize(100, 1)).toBe(115);
    expect(stepTextSize(130, 1)).toBe(150);
    expect(stepTextSize(150, 1)).toBe(150);
    expect(stepTextSize(115, -1)).toBe(100);
    expect(stepTextSize(100, -1)).toBe(100);
  });
  test("a stored value that isn't one of the steps reads as 100%", () => {
    expect(readTextSize("130")).toBe(130);
    expect(readTextSize("120")).toBe(100);
    expect(readTextSize(null)).toBe(100);
    expect(readTextSize("big")).toBe(100);
  });
});
