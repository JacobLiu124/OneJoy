import { describe, expect, it } from "vitest";
import { CHAPTERS, STEPS, dragProgress, scrollProgress, shuffled } from "@/lib/landing";

describe("CHAPTERS", () => {
  it("has the 66 books and 1,189 chapters", () => {
    expect(CHAPTERS).toHaveLength(66);
    expect(CHAPTERS.reduce((a, b) => a + b, 0)).toBe(1189);
  });
});

describe("shuffled", () => {
  it("is a permutation of 0..n-1", () => {
    expect([...shuffled(66)].sort((a, b) => a - b)).toEqual(Array.from({ length: 66 }, (_, i) => i));
  });
  it("is deterministic for a fixed random source", () => {
    expect(shuffled(5, () => 0)).toEqual(shuffled(5, () => 0));
  });
});

describe("scrollProgress", () => {
  it("is the share of the page scrolled, clamped to 0..1", () => {
    expect(scrollProgress(0, 1000)).toBe(0);
    expect(scrollProgress(500, 1000)).toBe(0.5);
    expect(scrollProgress(2000, 1000)).toBe(1);
    expect(scrollProgress(-50, 1000)).toBe(0);
  });
  it("is 0 when the page doesn't scroll", () => {
    expect(scrollProgress(10, 0)).toBe(0);
  });
});

describe("dragProgress", () => {
  it("maps the pointer onto the track, clamped to 0..1", () => {
    expect(dragProgress(150, 0, 100, 200)).toBe(0.25);
    expect(dragProgress(50, 0, 100, 200)).toBe(0);
    expect(dragProgress(400, 0, 100, 200)).toBe(1);
  });
  it("allows for where the star was grabbed", () => {
    expect(dragProgress(160, 10, 100, 200)).toBe(0.25);
  });
});

describe("STEPS", () => {
  it("runs from dawn to night", () => {
    expect(STEPS.map((s) => s.clock)).toEqual(["6:40 AM", "6:58 AM", "7:02 AM", "12:30 PM", "9:40 PM"]);
  });
});
