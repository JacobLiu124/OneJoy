import { describe, expect, test } from "vitest";
import {
  commentSchema,
  generalPostSchema,
  groupSchema,
  readingEditSchema,
  readingPostSchema,
  readingSchema,
  signUpSchema,
} from "@/lib/validation";

const goodSignUp = {
  email: "ann@example.com",
  password: "longenough",
  username: "ann_1",
  displayName: "Ann",
  ageConfirmed: "on",
  timezone: "Europe/London",
};

describe("signUpSchema", () => {
  test("accepts a valid sign-up and lowercases the username", () => {
    const r = signUpSchema.safeParse({ ...goodSignUp, username: "Ann_1" });
    expect(r.success).toBe(true);
    expect(r.data?.username).toBe("ann_1");
  });
  test("rejects a too-short username", () => {
    expect(signUpSchema.safeParse({ ...goodSignUp, username: "ab" }).success).toBe(false);
  });
  test("requires the 16+ and terms checkbox", () => {
    const r = signUpSchema.safeParse({ ...goodSignUp, ageConfirmed: undefined });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe("You must be 16 or older and agree to the terms.");
  });
  test("requires an 8+ character password", () => {
    expect(signUpSchema.safeParse({ ...goodSignUp, password: "short" }).success).toBe(false);
  });
});

describe("post and comment limits", () => {
  test("reading post needs a reflection", () => {
    const r = readingPostSchema.safeParse({ body: "  ", readRef: "Psalm 23" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe("Write a reflection first.");
    expect(readingPostSchema.safeParse({ body: "See @john3:16", readRef: "John 3" }).success).toBe(true);
  });
  test("editing a reading post needs a reflection", () => {
    expect(readingEditSchema.safeParse({ body: "" }).success).toBe(false);
    expect(readingEditSchema.safeParse({ body: "Still thinking" }).data).toEqual({ body: "Still thinking" });
  });
  test("a reading post must say what was read", () => {
    const r = readingPostSchema.safeParse({ body: "Stood out", readRef: "  " });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe("Add what you read, like Psalm 23.");
  });
  test("what you read is at most 60 characters, blank allowed", () => {
    expect(readingSchema.safeParse("a".repeat(61)).success).toBe(false);
    expect(readingSchema.safeParse("  John 3 ").data).toBe("John 3");
    expect(readingSchema.safeParse("").success).toBe(true);
  });
  test("reflection over 1000 characters is rejected", () => {
    expect(readingPostSchema.safeParse({ body: "a".repeat(1001) }).success).toBe(false);
  });
  test("general post needs a body", () => {
    expect(generalPostSchema.safeParse({ title: "Hi", body: "  " }).success).toBe(false);
  });
  test("comment length 1..1000", () => {
    expect(commentSchema.safeParse({ body: "" }).success).toBe(false);
    expect(commentSchema.safeParse({ body: "a".repeat(1001) }).success).toBe(false);
    expect(commentSchema.safeParse({ body: "amen" }).success).toBe(true);
  });
  test("group name 3..60 and a known denomination", () => {
    expect(groupSchema.safeParse({ name: "ab", visibility: "public" }).success).toBe(false);
    expect(
      groupSchema.safeParse({ name: "Grace", visibility: "public", denomination: "catholic" }).success,
    ).toBe(false);
    expect(
      groupSchema.safeParse({ name: "Grace", visibility: "private", denomination: "baptist" }).success,
    ).toBe(true);
  });
});
