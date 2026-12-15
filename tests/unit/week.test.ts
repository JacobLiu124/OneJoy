import { describe, expect, test } from "vitest";
import { weekDays } from "@/lib/week";

// Mon..Sun, today = Thursday (index 3).
const R = true;
const _ = false;

describe("weekDays", () => {
  test("past days are read or missed, today and later are today or upcoming", () => {
    expect(weekDays([R, _, R, _, _, _, _], 3)).toEqual([
      "read",
      "missed",
      "read",
      "today",
      "upcoming",
      "upcoming",
      "upcoming",
    ]);
  });
  test("today shows as read once you've checked in", () => {
    expect(weekDays([_, _, _, R, _, _, _], 3)[3]).toBe("read");
  });
});
