import "server-only";
import { NIV_VERSION_ID, normaliseQuotes, quoteLabel } from "./quotes";

const API = "https://api.youversion.com/v1";
const MAX_QUOTES = 5;
const MAX_BODY = 1000;
// Psalm 119 has the most verses of any chapter.
const MAX_VERSE = 176;
// Give up on a slow YouVersion so posting shows an error instead of hanging.
const CHECK_TIMEOUT_MS = 5000;

type Check = "ok" | "missing" | "failed";

async function checkWithYouVersion(id: string, key: string): Promise<Check> {
  try {
    const res = await fetch(`${API}/bibles/${NIV_VERSION_ID}/passages/${id}`, {
      headers: { "X-YVP-App-Key": key },
      cache: "no-store",
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    });
    if (res.ok) return "ok";
    return res.status === 404 ? "missing" : "failed";
  } catch {
    return "failed";
  }
}

/** Offline stand-in for local dev, e2e and CI: book and chapter were already checked. */
function checkFake(id: string): Check {
  const verses = id.split(".")[2];
  if (!verses) return "ok";
  return verses.split("-").every((v) => Number(v) <= MAX_VERSE) ? "ok" : "missing";
}

/**
 * Tidies the @ quotes in a post body and checks each passage exists in the NIV before it's saved.
 * Returns the body to save, or the error to show.
 */
export async function prepareQuotedBody(body: string): Promise<{ body: string } | { error: string }> {
  const normalised = normaliseQuotes(body);
  if ("error" in normalised) return normalised;
  const { text, ids } = normalised;
  // Tidying makes quotes longer (`@jn3` → `@JHN.3`), so check the length that gets saved.
  if (text.length > MAX_BODY) return { error: `Keep your reflection to ${MAX_BODY} characters.` };
  if (ids.length === 0) return { body: text };
  if (ids.length > MAX_QUOTES) return { error: `Up to ${MAX_QUOTES} quotes per post.` };

  const key = process.env.NEXT_PUBLIC_YOUVERSION_APP_KEY ?? "";
  const fake = process.env.YOUVERSION_FAKE === "1" && process.env.VERCEL_ENV !== "production";
  if (!fake && !key) return { error: "Quotes aren't set up yet." };

  const results = await Promise.all(ids.map((id) => (fake ? checkFake(id) : checkWithYouVersion(id, key))));
  const missing = ids.find((_, i) => results[i] === "missing");
  if (missing) return { error: `We couldn't find ${quoteLabel(missing)}.` };
  if (results.includes("failed")) {
    return { error: "We couldn't check your quote right now, try again in a moment." };
  }
  return { body: text };
}
