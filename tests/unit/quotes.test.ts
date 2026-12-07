import { describe, expect, test } from "vitest";
import { normaliseQuotes, quoteLabel, splitQuoted, toEditable } from "@/lib/quotes";

const n = (t: string) => normaliseQuotes(t);

describe("normaliseQuotes", () => {
  test("accepted forms become USFM ids", () => {
    expect(n("see @john3:16")).toEqual({ text: "see @JHN.3.16", ids: ["JHN.3.16"] });
    expect(n("@JHN3:16")).toEqual({ text: "@JHN.3.16", ids: ["JHN.3.16"] });
    expect(n("@Psalm 23")).toEqual({ text: "@PSA.23", ids: ["PSA.23"] });
    expect(n("@rom8:28-30")).toEqual({ text: "@ROM.8.28-30", ids: ["ROM.8.28-30"] });
    expect(n("@1 john 4:8 and @1jn4:8")).toEqual({ text: "@1JN.4.8 and @1JN.4.8", ids: ["1JN.4.8"] });
    expect(n("@jn3:16 @ps23 @1cor13")).toEqual({
      text: "@JHN.3.16 @PSA.23 @1CO.13",
      ids: ["JHN.3.16", "PSA.23", "1CO.13"],
    });
    expect(n("@Song of Songs 2:4")).toEqual({ text: "@SNG.2.4", ids: ["SNG.2.4"] });
  });

  test("the stored form round-trips", () => {
    expect(n("@JHN.3.16")).toEqual({ text: "@JHN.3.16", ids: ["JHN.3.16"] });
    expect(n("@ROM.8.28-30 @PSA.23")).toEqual({
      text: "@ROM.8.28-30 @PSA.23",
      ids: ["ROM.8.28-30", "PSA.23"],
    });
  });

  test("text without a quote is left alone", () => {
    for (const t of [
      "john 3:16",
      "jhn3:16",
      "me@church.org",
      "@ 7pm",
      "@everyone",
      "@Jude",
      "email me@x.com 3",
    ])
      expect(n(t)).toEqual({ text: t, ids: [] });
  });

  test("punctuation around quotes stays as text", () => {
    expect(n("(@john3:16), @rom8:28.")).toEqual({
      text: "(@JHN.3.16), @ROM.8.28.",
      ids: ["JHN.3.16", "ROM.8.28"],
    });
  });

  test("a dot works like a colon", () => {
    expect(n("@john 3.16")).toEqual({ text: "@JHN.3.16", ids: ["JHN.3.16"] });
    expect(n("@john3.16-18")).toEqual({ text: "@JHN.3.16-18", ids: ["JHN.3.16-18"] });
  });

  test("nothing unchecked trails a quote", () => {
    expect(n("@john3:16.99")).toEqual({ error: "We couldn't read @john3:16.99." });
    expect(n("@john3:16-18-20")).toEqual({ error: "We couldn't read @john3:16-18-20." });
  });

  test("an unknown word with only a number stays text", () => {
    for (const t of ["@team 2", "@church 7pm", "thanks @mike 3 of us"])
      expect(n(t)).toEqual({ text: t, ids: [] });
    expect(n("@jhon3:16")).toEqual({ error: "We don't know the book in @jhon3:16." });
  });

  test("errors name the problem", () => {
    expect(n("@xyz3:1")).toEqual({ error: "We don't know the book in @xyz3:1." });
    expect(n("@john22")).toEqual({ error: "John has 21 chapters." });
    expect(n("@ps151")).toEqual({ error: "Psalms has 150 chapters." });
    expect(n("@rom3:21-4:2")).toEqual({ error: "Quote one chapter at a time." });
    expect(n("@john3:18-16")).toEqual({ error: "That range runs backwards." });
  });
});

describe("display", () => {
  test("quoteLabel reads like a reference", () => {
    expect(quoteLabel("JHN.3.16-18")).toBe("John 3:16–18");
    expect(quoteLabel("PSA.23")).toBe("Psalm 23");
    expect(quoteLabel("PSA.23.1")).toBe("Psalm 23:1");
    expect(quoteLabel("1JN.4.8")).toBe("1 John 4:8");
  });

  test("toEditable turns stored ids back into typed quotes", () => {
    expect(toEditable("a @JHN.3.16 b @1JN.4.8 @PSA.23")).toBe("a @John3:16 b @1John4:8 @Psalm23");
    expect(toEditable("@ROM.8.28-30")).toBe("@Romans8:28-30");
    expect(normaliseQuotes(toEditable("x @1JN.4.8 @SNG.2.4"))).toEqual({
      text: "x @1JN.4.8 @SNG.2.4",
      ids: ["1JN.4.8", "SNG.2.4"],
    });
  });

  test("splitQuoted cuts stored bodies into text and quotes", () => {
    expect(splitQuoted("Hi @JHN.3.16!")).toEqual([
      { text: "Hi " },
      { id: "JHN.3.16", label: "John 3:16" },
      { text: "!" },
    ]);
    expect(splitQuoted("plain @john3:16")).toEqual([{ text: "plain @john3:16" }]);
    expect(splitQuoted("@XYZ.1.1")).toEqual([{ text: "@XYZ.1.1" }]);
  });
});
