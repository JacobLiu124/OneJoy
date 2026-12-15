import { describe, expect, test } from "vitest";
import {
  commentSchema,
  debateCommentSchema,
  debateSchema,
  generalPostSchema,
  groupSchema,
  readingEditSchema,
  readingPostSchema,
  readingSchema,
  resetPasswordSchema,
  signUpSchema,
} from "@/lib/validation";

const goodSignUp = {
  email: "ann@example.com",
  password: "long-enough",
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
    expect(signUpSchema.safeParse({ ...goodSignUp, password: "sh!rt" }).success).toBe(false);
  });
  test("requires a symbol in the password", () => {
    const r = signUpSchema.safeParse({ ...goodSignUp, password: "longenough1" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe("Include at least one symbol, like ! ? # or @.");
  });
  test("any non-letter, non-number counts as a symbol, but a space or an accented letter doesn't", () => {
    for (const p of ["grace-and-peace", "grace_and_peace", "grace.and.peace", "grace&peace1"]) {
      expect(signUpSchema.safeParse({ ...goodSignUp, password: p }).success).toBe(true);
    }
    for (const p of ["grace and peace", "élévation123"]) {
      expect(signUpSchema.safeParse({ ...goodSignUp, password: p }).success).toBe(false);
    }
  });
  test("reset uses the same rule", () => {
    expect(resetPasswordSchema.safeParse({ password: "longenough1" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ password: "long-enough1" }).success).toBe(true);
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

describe("debateSchema", () => {
  const good = {
    statement: "Infants should be baptised.",
    background: "",
    side: "affirmative",
    teamSize: "2",
    turnHours: "12",
    startsAt: "2026-12-17T18:00",
    access: "public",
    readers: "everyone",
    callOut: "@Grace_Kim",
    teammates: "@Sam",
  };
  const words = (n: number) => Array(n).fill("word").join(" ");
  const ok = (change: object) => debateSchema.safeParse({ ...good, ...change }).success;

  test("turns the form into what the database takes", () => {
    const { data } = debateSchema.safeParse(good);
    expect(data).toMatchObject({ teamSize: 2, turnHours: 12, isPrivate: false, isHidden: false });
    expect(data?.callOut).toBe("grace_kim");
    expect(data?.teammates).toEqual(["sam"]);
    expect(debateSchema.parse({ ...good, teamSize: "3", teammates: "sam, @joel_t  sam" }).teammates).toEqual([
      "sam",
      "joel_t",
    ]);
  });

  test("holds each limit at its edge", () => {
    expect(ok({ statement: "a".repeat(150) })).toBe(true);
    expect(ok({ statement: "a".repeat(151) })).toBe(false);
    expect(ok({ statement: "  " })).toBe(false);
    expect(ok({ background: words(150) })).toBe(true);
    expect(ok({ background: words(151) })).toBe(false);
    expect(ok({ teamSize: "4" })).toBe(true);
    expect(ok({ teamSize: "5" })).toBe(false);
    expect(ok({ teamSize: "0" })).toBe(false);
    expect(ok({ turnHours: "24" })).toBe(true);
    expect(ok({ turnHours: "18" })).toBe(false);
    expect(ok({ side: "neither" })).toBe(false);
    expect(ok({ startsAt: "" })).toBe(false);
  });

  test("a team can't invite more people than it has seats", () => {
    expect(ok({ teamSize: "2", teammates: "sam" })).toBe(true);
    expect(ok({ teamSize: "2", teammates: "sam joel" })).toBe(false);
    expect(ok({ teamSize: "1", teammates: "" })).toBe(true);
  });

  test("only an invite-only debate is hidden", () => {
    const hidden = (access: string) => debateSchema.parse({ ...good, access, readers: "invited" }).isHidden;
    expect(hidden("invited")).toBe(true);
    expect(hidden("public")).toBe(false);
  });

  test("a reader's comment is up to 100 words", () => {
    expect(debateCommentSchema.safeParse(words(100)).success).toBe(true);
    expect(debateCommentSchema.safeParse(words(101)).success).toBe(false);
    expect(debateCommentSchema.safeParse(" ").success).toBe(false);
  });
});
