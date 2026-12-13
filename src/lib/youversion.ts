import "server-only";
import { NIV_VERSION_ID, findQuotes, notInNiv, tidyQuotes, type QuoteProblem } from "./quotes";

const API = "https://api.youversion.com/v1";
const MAX_QUOTES = 10;
// However many quotes are wrong, the list under the box shows at most this many.
const MAX_PROBLEMS = 10;
const MAX_BODY = 1000;
// Psalm 119 has the most verses of any chapter.
const MAX_VERSE = 176;
// Give up on a slow YouVersion so posting shows an error instead of hanging.
const CHECK_TIMEOUT_MS = 5000;

/** Heading for the list of quotes that stopped a post. */
export const QUOTES_NEED_FIXING = "These quotes need fixing:";

type Check = "ok" | "missing" | "failed";
export type PreparedBody = { body: string } | { error: string; problems?: string[] };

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
 * Returns the body to save, or the error to show: for bad quotes, every one of them (up to 10) in
 * the order they were typed. Posts use the defaults. Debate points are longer, and with
 * `whenUnchecked: "allow"` they still go out when YouVersion can't answer: an outage mustn't cost
 * a team its turn.
 */
export async function prepareQuotedBody(
  body: string,
  options: { maxChars?: number; maxQuotes?: number; noun?: string; whenUnchecked?: "refuse" | "allow" } = {},
): Promise<PreparedBody> {
  const { maxChars = MAX_BODY, maxQuotes = MAX_QUOTES, noun = "post", whenUnchecked = "refuse" } = options;
  const { quotes, problems } = findQuotes(body);
  // Tidying makes quotes longer (`@jn3` → `@JHN.3`), so check the length that gets saved.
  const text = tidyQuotes(body, quotes);
  if (text.length > maxChars) return { error: `Keep your ${noun} to ${maxChars} characters.` };
  const ids = [...new Set(quotes.map((q) => q.id))];
  if (ids.length > maxQuotes) return { error: `Up to ${maxQuotes} quotes per ${noun}.` };

  let failed = false;
  if (ids.length > 0) {
    const key = process.env.NEXT_PUBLIC_YOUVERSION_APP_KEY ?? "";
    const fake = process.env.YOUVERSION_FAKE === "1" && process.env.VERCEL_ENV !== "production";
    const ready = fake || Boolean(key);
    if (!ready && whenUnchecked === "refuse") return { error: "Quotes aren't set up yet." };
    // Only ask YouVersion when the list could still have room for what it finds.
    if (ready && problems.length < MAX_PROBLEMS) {
      const results = await Promise.all(
        ids.map((id) => (fake ? checkFake(id) : checkWithYouVersion(id, key))),
      );
      const missing = new Set(ids.filter((_, i) => results[i] === "missing"));
      // Name a missing passage once, where it was first typed.
      const named = new Set<string>();
      for (const q of quotes) {
        if (!missing.has(q.id) || named.has(q.id)) continue;
        named.add(q.id);
        problems.push({ start: q.start, message: `${q.raw} — ${notInNiv(q.id)}` } satisfies QuoteProblem);
      }
      failed = results.includes("failed");
    }
  }

  if (problems.length) {
    const ordered = problems.sort((a, b) => a.start - b.start).slice(0, MAX_PROBLEMS);
    return { error: QUOTES_NEED_FIXING, problems: ordered.map((p) => p.message) };
  }
  if (failed && whenUnchecked === "refuse")
    return { error: "We couldn't check your quote right now, try again in a moment." };
  return { body: text };
}
