import { expect, test } from "vitest";
import { isRecoverySession } from "@/lib/recovery";

const now = 1_800_000_000;

test("an email-link session from a minute ago can reset", () => {
  expect(isRecoverySession({ amr: [{ method: "otp", timestamp: now - 60 }] }, now)).toBe(true);
});

test("an email-link session older than 15 minutes can't", () => {
  expect(isRecoverySession({ amr: [{ method: "otp", timestamp: now - 901 }] }, now)).toBe(false);
});

test("a password sign-in can't, however recent", () => {
  expect(isRecoverySession({ amr: [{ method: "password", timestamp: now - 5 }] }, now)).toBe(false);
});

test("no session can't", () => {
  expect(isRecoverySession(null, now)).toBe(false);
  expect(isRecoverySession({}, now)).toBe(false);
});
