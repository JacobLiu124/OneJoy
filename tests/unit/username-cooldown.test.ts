import { expect, test } from "vitest";
import { usernameLockedUntil } from "@/lib/username";

const now = Date.parse("2026-12-01T12:00:00Z");

test("never changed: free to change", () => {
  expect(usernameLockedUntil(null, "UTC", now)).toBeNull();
});

test("changed 10 days ago: locked until 30 days after the change, in your timezone", () => {
  expect(usernameLockedUntil("2026-11-21T12:00:00Z", "UTC", now)).toBe("21 December");
  expect(usernameLockedUntil("2026-11-21T20:00:00Z", "Australia/Sydney", now)).toBe("22 December");
});

test("changed more than 30 days ago: free again", () => {
  expect(usernameLockedUntil("2026-10-01T12:00:00Z", "UTC", now)).toBeNull();
});
