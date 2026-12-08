import { expect, test } from "vitest";
import { isRecoverySession } from "@/lib/recovery";

const now = 1_800_000_000;
const sentAt = (sec: number) => new Date(sec * 1000).toISOString();
const otp = (timestamp: number) => ({ amr: [{ method: "otp", timestamp }] });

test("a reset-link session from a minute ago can reset", () => {
  expect(isRecoverySession(otp(now - 60), sentAt(now - 120), now)).toBe(true);
});

test("a reset-link session older than 15 minutes can't", () => {
  expect(isRecoverySession(otp(now - 901), sentAt(now - 1000), now)).toBe(false);
});

test("a password sign-in can't, however recent", () => {
  expect(
    isRecoverySession({ amr: [{ method: "password", timestamp: now - 5 }] }, sentAt(now - 60), now),
  ).toBe(false);
});

test("an email-link session with no reset ever asked for can't (a sign-up confirmation)", () => {
  expect(isRecoverySession(otp(now - 60), null, now)).toBe(false);
});

test("an email-link session from before the reset was asked for can't", () => {
  expect(isRecoverySession(otp(now - 300), sentAt(now - 60), now)).toBe(false);
});

test("a reset email older than an hour doesn't count", () => {
  expect(isRecoverySession(otp(now - 60), sentAt(now - 3700), now)).toBe(false);
});

test("a server clock a little behind Supabase's still lets a fresh link through", () => {
  expect(isRecoverySession(otp(now + 30), sentAt(now + 20), now)).toBe(true);
});

test("no session can't", () => {
  expect(isRecoverySession(null, sentAt(now - 60), now)).toBe(false);
  expect(isRecoverySession({}, sentAt(now - 60), now)).toBe(false);
});
