import { expect, test } from "vitest";
import { ago, formatWhen } from "@/lib/format";

test("a start time reads the way you'd say it", () => {
  expect(formatWhen("2026-12-17T18:00:00Z", "UTC")).toBe("Thu 17 Dec, 6 pm");
  expect(formatWhen("2026-12-17T18:30:00Z", "America/New_York")).toBe("Thu 17 Dec, 1:30 pm");
});

test("how long ago, then the day", () => {
  const now = new Date("2026-12-18T12:00:00Z");
  expect(ago("2026-12-18T11:59:40Z", "UTC", now)).toBe("Just now");
  expect(ago("2026-12-18T11:15:00Z", "UTC", now)).toBe("45m ago");
  expect(ago("2026-12-18T08:00:00Z", "UTC", now)).toBe("4h ago");
  expect(ago("2026-12-16T08:00:00Z", "UTC", now)).toBe("Wed 16 Dec");
});
