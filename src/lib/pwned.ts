import { createHash } from "node:crypto";

export const LEAKED_PASSWORD_MESSAGE =
  "This password has appeared in a data breach, so it isn't safe. Please choose a different one.";

/** e2e only: no network, and only this password counts as leaked. Never honoured in production. */
const FAKE_LEAKED = "Pwned-Test-123";

/**
 * Has this password appeared in a known breach? Asks HaveIBeenPwned's free range API with k-anonymity:
 * only the first 5 characters of the password's SHA-1 leave the server, and padding hides how many
 * matches came back. `null` means the check couldn't run (timeout, outage), and callers let it through.
 */
export async function isPwned(password: string, fetchImpl: typeof fetch = fetch): Promise<boolean | null> {
  if (process.env.PWNED_FAKE === "1" && process.env.NODE_ENV !== "production") {
    return password === FAKE_LEAKED;
  }
  const hash = createHash("sha1").update(password, "utf8").digest("hex").toUpperCase();
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);
  try {
    const res = await fetchImpl(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true", "User-Agent": "OneJoy-password-check" },
      signal: AbortSignal.timeout(2000),
      cache: "no-store",
    });
    if (!res.ok) {
      console.warn("pwned check unavailable", res.status);
      return null;
    }
    for (const line of (await res.text()).split("\n")) {
      const [s, count] = line.trim().split(":");
      if (s === suffix) return Number(count) > 0;
    }
    return false;
  } catch (e) {
    console.warn("pwned check unavailable", e instanceof Error ? e.name : "error");
    return null;
  }
}

/** The message to show if the password is known to be leaked; otherwise nothing. */
export async function leakedPasswordError(
  password: string,
  fetchImpl?: typeof fetch,
): Promise<string | undefined> {
  return (await isPwned(password, fetchImpl)) === true ? LEAKED_PASSWORD_MESSAGE : undefined;
}
