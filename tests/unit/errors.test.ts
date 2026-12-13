import { readFileSync, readdirSync } from "node:fs";
import { expect, test, vi } from "vitest";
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

test("every code the debates migrations raise has a message", () => {
  const dir = "supabase/migrations";
  const files = readdirSync(dir).filter((f) => f.includes("_debates_"));
  expect(files.length).toBeGreaterThan(3);
  const raised = files.flatMap((f) =>
    [...readFileSync(`${dir}/${f}`, "utf8").matchAll(/raise exception '([a-z_]+)'/g)].map((m) => m[1]),
  );
  expect(raised.length).toBeGreaterThan(30);
  expect(raised.filter((code) => !(ERROR_CODES as string[]).includes(code))).toEqual([]);
});

test("unknown errors get a generic message and are logged", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const boom = new Error("boom");
    expect(friendlyError(boom)).toBe("Something went wrong. Please try again.");
    expect(friendlyError(null)).toBe("Something went wrong. Please try again.");
    // Object built-ins aren't error codes.
    expect(friendlyError({ message: "constructor" })).toBe("Something went wrong. Please try again.");
    expect(log).toHaveBeenCalledWith("Unexpected action error:", boom);
    expect(log).toHaveBeenCalledTimes(3);
  } finally {
    log.mockRestore();
  }
});

test("planned errors aren't logged", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    friendlyError({ message: "muted" });
    expect(log).not.toHaveBeenCalled();
  } finally {
    log.mockRestore();
  }
});
