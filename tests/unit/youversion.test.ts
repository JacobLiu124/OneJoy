import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { prepareQuotedBody } = await import("@/lib/youversion");

const CHECK_FAILED = "We couldn't check your quote right now, try again in a moment.";
let fetchMock: ReturnType<typeof vi.fn>;

const respond = (status: number) => new Response(status === 200 ? "{}" : "x", { status });

beforeEach(() => {
  fetchMock = vi.fn(async () => respond(200));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("NEXT_PUBLIC_YOUVERSION_APP_KEY", "test-key");
  vi.stubEnv("YOUVERSION_FAKE", "");
  vi.stubEnv("VERCEL_ENV", "");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("prepareQuotedBody", () => {
  test("a body without quotes goes through untouched and offline", async () => {
    expect(await prepareQuotedBody("just thoughts")).toEqual({ body: "just thoughts" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("a real passage is checked with NIV and saved tidied", async () => {
    expect(await prepareQuotedBody("see @john3:16")).toEqual({ body: "see @JHN.3.16" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.youversion.com/v1/bibles/111/passages/JHN.3.16");
    expect(new Headers(init.headers).get("X-YVP-App-Key")).toBe("test-key");
  });

  test("a passage YouVersion can't find is named", async () => {
    fetchMock.mockImplementation(async () => respond(404));
    expect(await prepareQuotedBody("@john3:99")).toEqual({ error: "We couldn't find John 3:99." });
  });

  test.each([403, 429, 500])("YouVersion answering %i means we couldn't check", async (status) => {
    fetchMock.mockImplementation(async () => respond(status));
    expect(await prepareQuotedBody("@john3:16")).toEqual({ error: CHECK_FAILED });
  });

  test("a network failure means we couldn't check", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect(await prepareQuotedBody("@john3:16")).toEqual({ error: CHECK_FAILED });
  });

  test("a YouVersion that never answers times out as couldn't check", async () => {
    // Hang until the request's signal aborts, like a stalled server.
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_, reject) => init.signal?.addEventListener("abort", () => reject(init.signal?.reason))),
    );
    // Fake timers can't reach AbortSignal.timeout, so hand out a signal the test fires itself.
    const clock = new AbortController();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(clock.signal);
    try {
      const result = prepareQuotedBody("@john3:16");
      expect(timeout).toHaveBeenCalledWith(5000);
      clock.abort(new DOMException("timed out", "TimeoutError"));
      expect(await result).toEqual({ error: CHECK_FAILED });
    } finally {
      timeout.mockRestore();
    }
  });

  test("not-found wins over a failed check", async () => {
    fetchMock.mockImplementation(async (url: string) => respond(url.endsWith("JHN.3.99") ? 404 : 500));
    expect(await prepareQuotedBody("@rom8:28 @john3:99")).toEqual({ error: "We couldn't find John 3:99." });
  });

  test("the same passage twice is checked once", async () => {
    await prepareQuotedBody("@john3:16 and again @JHN3:16");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("at most 5 quotes per post", async () => {
    const six = "@gen1 @exo1 @lev1 @num1 @deu1 @jos1";
    expect(await prepareQuotedBody(six)).toEqual({ error: "Up to 5 quotes per post." });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("the tidied reflection must still fit in 1000 characters", async () => {
    const body = "a".repeat(991) + " @1co13:4";
    expect(body.length).toBe(1000);
    expect(await prepareQuotedBody(body)).toEqual({ error: "Keep your reflection to 1000 characters." });
  });

  test("a bad quote is reported before any check", async () => {
    expect(await prepareQuotedBody("@john22")).toEqual({ error: "John has 21 chapters." });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("no key means quotes aren't set up", async () => {
    vi.stubEnv("NEXT_PUBLIC_YOUVERSION_APP_KEY", "");
    expect(await prepareQuotedBody("@john3:16")).toEqual({ error: "Quotes aren't set up yet." });
  });

  test("the fake check works offline outside production", async () => {
    vi.stubEnv("NEXT_PUBLIC_YOUVERSION_APP_KEY", "");
    vi.stubEnv("YOUVERSION_FAKE", "1");
    expect(await prepareQuotedBody("@john3:16")).toEqual({ body: "@JHN.3.16" });
    expect(await prepareQuotedBody("@john3:177")).toEqual({ error: "We couldn't find John 3:177." });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("the fake check is ignored in production", async () => {
    vi.stubEnv("NEXT_PUBLIC_YOUVERSION_APP_KEY", "");
    vi.stubEnv("YOUVERSION_FAKE", "1");
    vi.stubEnv("VERCEL_ENV", "production");
    expect(await prepareQuotedBody("@john3:16")).toEqual({ error: "Quotes aren't set up yet." });
  });
});
