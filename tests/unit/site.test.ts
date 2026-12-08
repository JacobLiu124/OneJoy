import { describe, expect, it } from "vitest";
import { CONTACT_EMAIL, siteUrl } from "@/lib/site";

describe("siteUrl", () => {
  it("uses NEXT_PUBLIC_SITE_URL without a trailing slash", () => {
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "https://a.test/" })).toBe("https://a.test");
  });
  it("falls back to Vercel's production address", () => {
    expect(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" })).toBe("https://x.vercel.app");
  });
  it("prefers NEXT_PUBLIC_SITE_URL over Vercel's address", () => {
    expect(
      siteUrl({ NEXT_PUBLIC_SITE_URL: "https://a.test", VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" }),
    ).toBe("https://a.test");
  });
  it("is localhost when nothing is set", () => {
    expect(siteUrl({})).toBe("http://localhost:3000");
  });
});

// The address goes on the terms and privacy pages. It stays empty until the owner gives it, and the
// pages PR must not ship while it is.
describe.skipIf(CONTACT_EMAIL === "")("CONTACT_EMAIL", () => {
  it("is the OneJoy Gmail address", () => {
    expect(CONTACT_EMAIL).toMatch(/^[^@\s]+@gmail\.com$/);
  });
});
