import { describe, expect, it } from "vitest";
import { CONTACT_EMAIL, e2eThrowEnabled, siteUrl } from "@/lib/site";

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

describe("CONTACT_EMAIL", () => {
  it("is the OneJoy Gmail address", () => {
    expect(CONTACT_EMAIL).toMatch(/^[^@\s]+@gmail\.com$/);
  });
});

describe("siteUrl with a mistyped setting", () => {
  it("adds https:// when the scheme is missing", () => {
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "onejoy.vercel.app" })).toBe("https://onejoy.vercel.app");
  });
  it("ignores a value that isn't an address and falls back", () => {
    expect(
      siteUrl({ NEXT_PUBLIC_SITE_URL: "not a url", VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" }),
    ).toBe("https://x.vercel.app");
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "http://" })).toBe("http://localhost:3000");
  });
});

describe("e2eThrowEnabled", () => {
  it("is on only when asked for, outside production", () => {
    expect(e2eThrowEnabled({ E2E_THROW: "1", NODE_ENV: "development" })).toBe(true);
    expect(e2eThrowEnabled({ E2E_THROW: "1", NODE_ENV: "production" })).toBe(false);
    expect(e2eThrowEnabled({ NODE_ENV: "development" })).toBe(false);
  });
});
