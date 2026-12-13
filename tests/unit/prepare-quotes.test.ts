import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { prepareQuotedBody } = await import("@/lib/youversion");

let status = 200;
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      if (!status) throw new TypeError("fetch failed");
      return new Response("{}", { status });
    }),
  );
  vi.stubEnv("NEXT_PUBLIC_YOUVERSION_APP_KEY", "test-key");
  vi.stubEnv("YOUVERSION_FAKE", "");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test("a debate point goes out even when YouVersion is down", async () => {
  status = 0;
  expect(await prepareQuotedBody("@john3:16", { whenUnchecked: "allow" })).toEqual({ body: "@JHN.3.16" });
  expect(await prepareQuotedBody("@john3:16")).toHaveProperty("error");
});

test("so does one when quotes aren't set up", async () => {
  vi.stubEnv("NEXT_PUBLIC_YOUVERSION_APP_KEY", "");
  expect(await prepareQuotedBody("@john3:16", { whenUnchecked: "allow" })).toEqual({ body: "@JHN.3.16" });
});

test("a passage that isn't there is refused either way", async () => {
  status = 404;
  expect(await prepareQuotedBody("@john3:99", { whenUnchecked: "allow" })).toHaveProperty("problems");
  expect(await prepareQuotedBody("@john3:99")).toHaveProperty("problems");
});

test("longer text is allowed where asked for", async () => {
  const long = "a".repeat(3000);
  expect(await prepareQuotedBody(long, { maxChars: 5000 })).toEqual({ body: long });
  expect(await prepareQuotedBody(long)).toHaveProperty("error");
});

test("a debate point can hold more quotes than a post", async () => {
  status = 200;
  const many = Array.from({ length: 20 }, (_, i) => `@john${i + 1}`).join(" ");
  expect(await prepareQuotedBody(many, { maxChars: 5000, maxQuotes: 30 })).toHaveProperty("body");
});
