import { afterEach, describe, expect, it, vi } from "vitest";
import { isPwned, LEAKED_PASSWORD_MESSAGE, leakedPasswordError } from "@/lib/pwned";

// SHA-1("password") = 5BAA6 1E4C9B93F3F0682250B6CF8331B7EE68FD8
const SUFFIX = "1E4C9B93F3F0682250B6CF8331B7EE68FD8";

function stub(body: string, status = 200) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- typed so tests can read mock.calls
  return vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response(body, { status }));
}

afterEach(() => vi.unstubAllEnvs());

describe("isPwned", () => {
  it("finds a leaked password, sending only the first 5 hash characters", async () => {
    const f = stub(`0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n${SUFFIX}:9545824\r\n`);
    expect(await isPwned("password", f)).toBe(true);
    const [url, init] = f.mock.calls[0];
    expect(String(url)).toMatch(/\/range\/5BAA6$/);
    expect(new Headers(init?.headers).get("Add-Padding")).toBe("true");
  });

  it("ignores padding rows with a count of 0", async () => {
    expect(await isPwned("password", stub(`${SUFFIX}:0\r\n`))).toBe(false);
  });

  it("is false when the password isn't in the range", async () => {
    expect(await isPwned("password", stub("0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n"))).toBe(false);
  });

  it("is null (unknown) when the service times out", async () => {
    const f = vi.fn(async () => {
      throw new DOMException("timed out", "TimeoutError");
    });
    expect(await isPwned("password", f)).toBeNull();
  });

  it("is null (unknown) when the service errors", async () => {
    expect(await isPwned("password", stub("", 503))).toBeNull();
  });

  it("in fake mode, flags only Pwned-Test-123 and makes no request", async () => {
    vi.stubEnv("PWNED_FAKE", "1");
    const f = stub("");
    expect(await isPwned("Pwned-Test-123", f)).toBe(true);
    expect(await isPwned("password", f)).toBe(false);
    expect(f).not.toHaveBeenCalled();
  });

  it("ignores fake mode in production", async () => {
    vi.stubEnv("PWNED_FAKE", "1");
    vi.stubEnv("NODE_ENV", "production");
    const f = stub(`${SUFFIX}:3\r\n`);
    expect(await isPwned("password", f)).toBe(true);
    expect(f).toHaveBeenCalled();
  });
});

describe("leakedPasswordError", () => {
  it("gives the message for a leaked password", async () => {
    expect(await leakedPasswordError("password", stub(`${SUFFIX}:3\r\n`))).toBe(LEAKED_PASSWORD_MESSAGE);
  });
  it("lets the password through when the check is unavailable", async () => {
    expect(await leakedPasswordError("password", stub("", 500))).toBeUndefined();
  });
});
