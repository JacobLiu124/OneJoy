import { expect, test } from "vitest";
import { ERROR_CODES, friendlyError } from "@/lib/errors";

test("every database error code has a friendly message", () => {
  for (const code of ERROR_CODES) {
    const msg = friendlyError({ message: code });
    expect(msg).not.toBe("Something went wrong. Please try again.");
    expect(msg.length).toBeGreaterThan(5);
  }
});

test("covers the codes the database raises", () => {
  expect(ERROR_CODES).toEqual(
    expect.arrayContaining([
      "not_checked_in",
      "not_today",
      "no_reading_today",
      "muted",
      "banned",
      "slow_mode",
      "demo_read_only",
      "global_reading_only",
      "not_member",
      "forbidden",
      "owner_must_transfer",
      "invalid_invite",
      "no_destination",
      "invalid_duration",
      "invalid_goal",
      "no_reference",
      "reference_too_long",
      "username_cooldown",
      "username_taken",
      "invalid_username",
      "unknown_book",
      "invalid_chapter",
      "invalid_denomination",
      "denomination_too_long",
      "request_not_found",
      "global_once_a_day",
    ]),
  );
});

test("unknown errors get a generic message", () => {
  expect(friendlyError(new Error("boom"))).toBe("Something went wrong. Please try again.");
  expect(friendlyError(null)).toBe("Something went wrong. Please try again.");
});
