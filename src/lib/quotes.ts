/**
 * Scripture quotes inside posts (#2). People quote on purpose with @ (`@john3:16`, `@Psalm 23`,
 * `@rom8:28-30`); on save each quote is tidied to `@` + its USFM passage id (`@JHN.3.16`), which is
 * what YouVersion's API takes. Without @ nothing is a quote.
 */
import { BOOKS, USFM_CODES } from "./books";

/** YouVersion's id for the New International Version 2011. */
export const NIV_VERSION_ID = 111;

export type Quote = { raw: string; id: string; start: number; end: number };

const SHORT_NAMES: Record<string, string> = {
  gn: "GEN",
  ge: "GEN",
  gen: "GEN",
  ex: "EXO",
  exod: "EXO",
  lv: "LEV",
  lev: "LEV",
  nu: "NUM",
  num: "NUM",
  dt: "DEU",
  deut: "DEU",
  jos: "JOS",
  josh: "JOS",
  jdg: "JDG",
  judg: "JDG",
  ru: "RUT",
  rth: "RUT",
  "1sm": "1SA",
  "1sam": "1SA",
  "2sm": "2SA",
  "2sam": "2SA",
  "1ki": "1KI",
  "1kgs": "1KI",
  "2ki": "2KI",
  "2kgs": "2KI",
  "1ch": "1CH",
  "1chr": "1CH",
  "2ch": "2CH",
  "2chr": "2CH",
  ezr: "EZR",
  ne: "NEH",
  neh: "NEH",
  est: "EST",
  esth: "EST",
  jb: "JOB",
  ps: "PSA",
  psa: "PSA",
  psalm: "PSA",
  pss: "PSA",
  pr: "PRO",
  prov: "PRO",
  ec: "ECC",
  ecc: "ECC",
  eccl: "ECC",
  song: "SNG",
  sos: "SNG",
  songofsolomon: "SNG",
  songofsongs: "SNG",
  is: "ISA",
  isa: "ISA",
  jr: "JER",
  jer: "JER",
  lam: "LAM",
  ez: "EZK",
  eze: "EZK",
  ezek: "EZK",
  dn: "DAN",
  dan: "DAN",
  ho: "HOS",
  hos: "HOS",
  jl: "JOL",
  joel: "JOL",
  am: "AMO",
  amos: "AMO",
  ob: "OBA",
  obad: "OBA",
  jon: "JON",
  jnh: "JON",
  mi: "MIC",
  mic: "MIC",
  na: "NAM",
  nah: "NAM",
  hab: "HAB",
  zep: "ZEP",
  zeph: "ZEP",
  hag: "HAG",
  zec: "ZEC",
  zech: "ZEC",
  mal: "MAL",
  mt: "MAT",
  matt: "MAT",
  mk: "MRK",
  mr: "MRK",
  mar: "MRK",
  lk: "LUK",
  lu: "LUK",
  jn: "JHN",
  joh: "JHN",
  ac: "ACT",
  acts: "ACT",
  ro: "ROM",
  rom: "ROM",
  "1co": "1CO",
  "1cor": "1CO",
  "2co": "2CO",
  "2cor": "2CO",
  ga: "GAL",
  gal: "GAL",
  eph: "EPH",
  php: "PHP",
  phil: "PHP",
  col: "COL",
  "1th": "1TH",
  "1thess": "1TH",
  "2th": "2TH",
  "2thess": "2TH",
  "1ti": "1TI",
  "1tim": "1TI",
  "2ti": "2TI",
  "2tim": "2TI",
  tit: "TIT",
  phm: "PHM",
  philem: "PHM",
  heb: "HEB",
  jas: "JAS",
  jm: "JAS",
  "1pe": "1PE",
  "1pet": "1PE",
  "2pe": "2PE",
  "2pet": "2PE",
  "1jn": "1JN",
  "1jo": "1JN",
  "2jn": "2JN",
  "2jo": "2JN",
  "3jn": "3JN",
  "3jo": "3JN",
  jud: "JUD",
  rev: "REV",
  re: "REV",
};

const key = (s: string) => s.toLowerCase().replace(/[\s.]+/g, "");

const BOOK_BY_KEY = new Map<string, string>(Object.entries(SHORT_NAMES));
BOOKS.forEach((b, i) => {
  BOOK_BY_KEY.set(key(b.name), USFM_CODES[i]);
  BOOK_BY_KEY.set(key(USFM_CODES[i]), USFM_CODES[i]);
});

const bookIndex = (code: string) => USFM_CODES.indexOf(code);
const displayName = (code: string) => {
  const name = BOOKS[bookIndex(code)].name;
  return name === "Psalms" ? "Psalm" : name;
};

// A stored quote (`@JHN.3.16-18`) or a typed one (`@john3:16`, `@1 john 4:8`, `@Song of Songs 2:4`,
// `@rom3:21-4:2`; a dot works like a colon). Never after a letter or digit, so email addresses stay text.
const STORED = String.raw`([1-3]?[A-Z]{2,3})\.(\d+)(?:\.(\d+)(?:-(\d+))?)?`;
const TYPED = String.raw`([1-3] ?)?([A-Za-z]+(?: of [A-Za-z]+)?) ?(\d+)(?:[:.](\d+)(?:-(\d+)(?:[:.](\d+))?)?)?`;
const QUOTE_RE = new RegExp(String.raw`(?<![\w@])@(?:${STORED}|${TYPED})`, "g");
const STORED_RE = new RegExp(String.raw`(?<![\w@])@${STORED}`, "g");

/** Something wrong with one @ token: where it starts, and the line to show for it. */
export type QuoteProblem = { start: number; message: string };

type Parsed = { quote: Quote } | { problem: QuoteProblem } | null;

/** A match, or a problem, or null when it isn't a quote after all (`@team 2`). */
function parseMatch(m: RegExpExecArray, text: string): Parsed {
  const raw = m[0];
  const bad = (reason: string, shown = raw): Parsed => ({
    problem: { start: m.index, message: `${shown} — ${reason}` },
  });
  const [, sCode, sCh, sV1, sV2, tNum, tBook, tCh, tV1, tV2, tV3] = m;
  let code: string | undefined;
  let chapter: number, v1: number | undefined, v2: number | undefined;
  if (sCode) {
    code = USFM_CODES.includes(sCode) ? sCode : undefined;
    [chapter, v1, v2] = [Number(sCh), sV1 ? Number(sV1) : undefined, sV2 ? Number(sV2) : undefined];
  } else {
    code = BOOK_BY_KEY.get(key((tNum ?? "") + tBook));
    if (tV3 !== undefined) return bad("quote one chapter at a time.");
    [chapter, v1, v2] = [Number(tCh), tV1 ? Number(tV1) : undefined, tV2 ? Number(tV2) : undefined];
  }
  // An unknown word with only a number is someone's words (`@team 2`); with a verse it's a bad quote.
  if (!code) return v1 === undefined ? null : bad("we don't know that book.");
  // Nothing unchecked may trail a quote: `@john3:16.99` would otherwise save `@JHN.3.16.99`.
  const trailing = text.slice(m.index + raw.length).match(/^[:.-]\d[\d:.-]*/);
  if (trailing) return bad("we couldn't read this quote.", raw + trailing[0]);
  const book = BOOKS[bookIndex(code)];
  if (chapter < 1 || chapter > book.chapters) {
    return bad(`${book.name} has ${book.chapters} chapter${book.chapters === 1 ? "" : "s"}.`);
  }
  if (v1 !== undefined && v2 !== undefined && v2 < v1) return bad("that range runs backwards.");
  const id =
    [code, chapter, v1].filter((x) => x !== undefined).join(".") + (v2 !== undefined ? `-${v2}` : "");
  if (v1 === 0) return bad(notInNiv(id));
  return { quote: { raw, id, start: m.index, end: m.index + raw.length } };
}

/** The reason shown for a passage the NIV doesn't have. */
export const notInNiv = (id: string) => `${quoteLabel(id)} isn't in the NIV.`;

/** Every quote in the text, and a problem for each @ token that looks like a quote but isn't one. */
export function findQuotes(text: string): { quotes: Quote[]; problems: QuoteProblem[] } {
  const quotes: Quote[] = [];
  const problems: QuoteProblem[] = [];
  for (const m of text.matchAll(QUOTE_RE)) {
    const p = parseMatch(m, text);
    if (!p) continue;
    if ("problem" in p) problems.push(p.problem);
    else quotes.push(p.quote);
  }
  return { quotes, problems };
}

/** The text with every quote rewritten as `@` + its USFM id; anything else is left as typed. */
export function tidyQuotes(text: string, quotes: Quote[]): string {
  let out = "";
  let at = 0;
  for (const q of quotes) {
    out += text.slice(at, q.start) + "@" + q.id;
    at = q.end;
  }
  return out + text.slice(at);
}

/** Rewrites every quote as `@` + its USFM id. `ids` are distinct, in order. Otherwise every problem. */
export function normaliseQuotes(text: string): { text: string; ids: string[] } | { errors: string[] } {
  const { quotes, problems } = findQuotes(text);
  if (problems.length) return { errors: problems.map((p) => p.message) };
  return { text: tidyQuotes(text, quotes), ids: [...new Set(quotes.map((q) => q.id))] };
}

/** "JHN.3.16-18" → "John 3:16–18", "PSA.23" → "Psalm 23". */
export function quoteLabel(id: string): string {
  const [code, chapter, verses] = id.split(".");
  return `${displayName(code)} ${chapter}${verses ? `:${verses.replace("-", "–")}` : ""}`;
}

/** The whole chapter a quote sits in, in the NIV on YouVersion: "JHN.3.16" → ".../111/JHN.3.NIV". */
export function chapterUrl(id: string): string {
  const [code, chapter] = id.split(".");
  return `https://www.bible.com/bible/${NIV_VERSION_ID}/${code}.${chapter}.NIV`;
}

/** "JHN.3.16" → "John 3". */
export function chapterLabel(id: string): string {
  const [code, chapter] = id.split(".");
  return `${displayName(code)} ${chapter}`;
}

/** Stored quotes back into something easy to edit: "@JHN.3.16" → "@John3:16". */
export function toEditable(text: string): string {
  return text.replace(STORED_RE, (raw, code: string, ch: string, v1?: string, v2?: string) => {
    if (!USFM_CODES.includes(code)) return raw;
    const name = displayName(code).replace(/\s+/g, "");
    return `@${name}${ch}${v1 ? `:${v1}` : ""}${v2 ? `-${v2}` : ""}`;
  });
}

/** A stored body cut into plain text and quotes, for showing it. */
export function splitQuoted(text: string): Array<{ text: string } | { id: string; label: string }> {
  const parts: Array<{ text: string } | { id: string; label: string }> = [];
  let at = 0;
  for (const m of text.matchAll(STORED_RE)) {
    if (!USFM_CODES.includes(m[1])) continue;
    const id = m[0].slice(1);
    if (m.index > at) parts.push({ text: text.slice(at, m.index) });
    parts.push({ id, label: quoteLabel(id) });
    at = m.index + m[0].length;
  }
  if (at < text.length || parts.length === 0) parts.push({ text: text.slice(at) });
  return parts;
}
