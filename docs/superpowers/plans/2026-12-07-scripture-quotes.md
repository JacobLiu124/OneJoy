# Scripture quotes with @ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** People quote a passage in a post by typing `@john3:16`; it's checked against YouVersion before saving, saved as `@JHN.3.16`, and shown as a link that opens YouVersion's NIV Bible card in a pop-up.

**Architecture:** A pure parser (`src/lib/quotes.ts`) finds, normalises and names `@` quotes. A server-only module (`src/lib/youversion.ts`) checks each passage with YouVersion's passages API (or a fake in dev/test) and returns the tidied body; the three post actions call it. Migration 15 drops the old `verse_ref`/`verse_text` columns. A client component renders bodies with quote buttons and lazy-loads YouVersion's `BibleCard` into a popover.

**Tech Stack:** Next.js 16.4.6 (App Router, Server Actions), React 19.3, Supabase Postgres (migrations, pgTAP), Vitest, Playwright, `@youversion/platform-react-ui@3.0.0`.

**Spec:** `docs/superpowers/specs/2026-12-07-scripture-quotes-design.md`

## Global Constraints

- NIV only: YouVersion version id **`111`**. Base URL `https://api.youversion.com/v1`; header `X-YVP-App-Key`.
- Env: `NEXT_PUBLIC_YOUVERSION_APP_KEY` (never committed); `YOUVERSION_FAKE=1` honoured only when `process.env.VERCEL_ENV !== "production"`.
- Stored form: `@` + USFM id: `@JHN.3`, `@JHN.3.16`, `@JHN.3.16-18`. No cross-chapter ranges.
- At most **5** distinct quotes per post.
- Error copy, exact:
  - unknown book: `We don't know the book in @xyz3:1.` (token as typed)
  - chapter too high: `John has 21 chapters.` (Psalms: `Psalms has 150 chapters.`)
  - cross-chapter: `Quote one chapter at a time.`
  - backwards range: `That range runs backwards.`
  - not found: `We couldn't find John 3:99.`
  - too many: `Up to 5 quotes per post.`
  - check failed: `We couldn't check your quote right now, try again in a moment.`
  - no key: `Quotes aren't set up yet.`
- Composer hint, exact: `Quote a passage with @, like @john3:16.`
- Every new or changed SQL function: `revoke execute … from public, anon; grant execute … to authenticated` (pgTAP test 10 enforces).
- New UI sizes in `rem`, not `px` (text size setting).
- Migration 15 reaches the live database only with Jacob's OK, pushed right after merge (old code calls the old RPC signatures).

## Review Focus

- **`@` that isn't a quote** (an email `me@church.org`, `@ 7pm`, `@everyone`, `@Jude`): stays plain text, saves fine, no error.
- **Quote at the edge of punctuation** (`(@john3:16)`, `@john3:16.`, `@john3:16,@rom8:28`): the token ends at the last digit; surrounding punctuation stays as text.
- **Same passage twice** in one post: checked once, counted once toward the 5.
- **Editing a post with quotes**: the edit box shows `@John3:16`, saving unchanged text re-validates and stores the same `@JHN.3.16`.
- **YouVersion down or rate-limited (429/5xx/network)** when saving: nothing is saved, friendly error, the typed text stays in the box.

---

### Task 1: Quote parser (`src/lib/quotes.ts`)

**Files:**
- Modify: `src/lib/books.ts` (export the USFM code list)
- Create: `src/lib/quotes.ts`
- Test: `tests/unit/quotes.test.ts`

**Interfaces:**
- Produces:
  - `export const USFM_CODES: string[]` in `books.ts` (rename the private `TABS`; `bookTab` keeps working).
  - `export type Quote = { raw: string; id: string; start: number; end: number }` — `raw` as typed (incl. `@`), `id` USFM without `@` (`"JHN.3.16-18"`), `start/end` offsets in the input.
  - `export function findQuotes(text: string): { quotes: Quote[]; errors: string[] }` — quote tokens and error messages (spec copy), in order of appearance.
  - `export function normaliseQuotes(text: string): { text: string; ids: string[] } | { error: string }` — replaces each quote with `@` + id; `ids` distinct, in order; first error wins.
  - `export function quoteLabel(id: string): string` — `"JHN.3.16-18"` → `"John 3:16–18"` (en dash), `"PSA.23"` → `"Psalm 23"`, `"PSA.23.1"` → `"Psalm 23:1"`.
  - `export function toEditable(text: string): string` — `@JHN.3.16` → `@John3:16`, `@1JN.4.8` → `@1John4:8`, `@PSA.23` → `@Psalm23`.
  - `export const NIV_VERSION_ID = 111` (used by the server check and the client card).
  - `export function splitQuoted(text: string): Array<{ text: string } | { id: string; label: string }>` — for rendering stored bodies (only matches stored `@CODE.c[.v[-v]]` tokens).

- [ ] **Step 1: Write the failing tests** in `tests/unit/quotes.test.ts`:

```ts
const n = (t: string) => normaliseQuotes(t);
test("accepted forms", () => {
  expect(n("see @john3:16")).toEqual({ text: "see @JHN.3.16", ids: ["JHN.3.16"] });
  expect(n("@JHN3:16")).toEqual({ text: "@JHN.3.16", ids: ["JHN.3.16"] });
  expect(n("@Psalm 23")).toEqual({ text: "@PSA.23", ids: ["PSA.23"] });
  expect(n("@rom8:28-30")).toEqual({ text: "@ROM.8.28-30", ids: ["ROM.8.28-30"] });
  expect(n("@1 john 4:8 and @1jn4:8")).toEqual({ text: "@1JN.4.8 and @1JN.4.8", ids: ["1JN.4.8"] });
  expect(n("@jn3:16 @ps23 @1cor13")).toEqual({ text: "@JHN.3.16 @PSA.23 @1CO.13", ids: ["JHN.3.16", "PSA.23", "1CO.13"] });
  expect(n("@JHN.3.16")).toEqual({ text: "@JHN.3.16", ids: ["JHN.3.16"] }); // stored form round-trips
});
test("plain text is left alone", () => {
  for (const t of ["john 3:16", "jhn3:16", "me@church.org", "@ 7pm", "@everyone", "@Jude"])
    expect(n(t)).toEqual({ text: t, ids: [] });
});
test("punctuation around quotes", () => {
  expect(n("(@john3:16), @rom8:28.")).toEqual({ text: "(@JHN.3.16), @ROM.8.28.", ids: ["JHN.3.16", "ROM.8.28"] });
});
test("errors", () => {
  expect(n("@xyz3:1")).toEqual({ error: "We don't know the book in @xyz3:1." });
  expect(n("@john22")).toEqual({ error: "John has 21 chapters." });
  expect(n("@rom3:21-4:2")).toEqual({ error: "Quote one chapter at a time." });
  expect(n("@john3:18-16")).toEqual({ error: "That range runs backwards." });
});
test("labels and editing", () => {
  expect(quoteLabel("JHN.3.16-18")).toBe("John 3:16–18");
  expect(quoteLabel("PSA.23")).toBe("Psalm 23");
  expect(toEditable("a @JHN.3.16 b @1JN.4.8 @PSA.23")).toBe("a @John3:16 b @1John4:8 @Psalm23");
  expect(splitQuoted("Hi @JHN.3.16!")).toEqual([{ text: "Hi " }, { id: "JHN.3.16", label: "John 3:16" }, { text: "!" }]);
});
```

`@xyz3:1` errors because it has `@`+letters+chapter; `@everyone`/`@Jude` have no chapter so stay text. A token is book-like when `@` is followed by an optional `1-3` digit, optional space, letters (and optional `.`), optional space, then digits.

- [ ] **Step 2: Run to see it fail** — `npx vitest run tests/unit/quotes.test.ts` → FAIL (module not found).
- [ ] **Step 3: Implement** the functions above. Book lookup is case-insensitive with spaces removed, against: `BOOKS[i].name`, `USFM_CODES[i]`, `"Psalm"`, and a short-name table you write (at least `gn ex lv nu dt jos jdg ru 1sm 2sm 1ki 2ki 1ch 2ch ezr ne est jb ps psa pr prov ec ecc song sos is isa jr jer lam ez eze dn dan ho jl am ob jon mi na hab zep hag zec mal mt matt mk mr lk jn joh ac rom ro 1co 1cor 2co 2cor ga gal eph php phil col 1th 1thess 2th 2thess 1ti 1tim 2ti 2tim tit phm philem heb jas jm 1pe 1pet 2pe 2pet 1jn 1jo 2jn 3jn jud rev re`). Chapter counts come from `BOOKS`.
- [ ] **Step 4: Run** `npx vitest run tests/unit` → PASS (incl. existing `book-tabs` tests).
- [ ] **Step 5: Commit** `feat(quotes): parse @ passage quotes (#2)`.

### Task 2: YouVersion check (`src/lib/youversion.ts`)

**Files:**
- Create: `src/lib/youversion.ts` (starts with `import "server-only";` if the package is present, else a comment; check `package.json`)
- Test: `tests/unit/youversion.test.ts`
- Modify: `.env.example` (add `NEXT_PUBLIC_YOUVERSION_APP_KEY=` and `# YOUVERSION_FAKE=1`)

**Interfaces:**
- Consumes: `normaliseQuotes`, `quoteLabel`, `NIV_VERSION_ID` (Task 1).
- Produces:
  - `export async function prepareQuotedBody(body: string): Promise<{ body: string } | { error: string }>` — normalise; >5 ids → error; no ids → return as is (no network); else check each id.

- [ ] **Step 1: Write failing tests** with `vi.stubGlobal("fetch", …)` and `vi.stubEnv`:
  - no quotes → `{ body }` and `fetch` not called.
  - 200 for `JHN.3.16` → `{ body: "@JHN.3.16" }`; assert URL `https://api.youversion.com/v1/bibles/111/passages/JHN.3.16` and header `X-YVP-App-Key`.
  - 404 → `{ error: "We couldn't find John 3:99." }`.
  - 403, 429, 500 and a rejected fetch → `{ error: "We couldn't check your quote right now, try again in a moment." }`.
  - duplicate quote → one fetch.
  - 6 distinct quotes → `{ error: "Up to 5 quotes per post." }`, no fetch.
  - no key, no fake → `{ error: "Quotes aren't set up yet." }`.
  - `YOUVERSION_FAKE=1` → no fetch; `@john3:16` ok, `@john3:177` → not-found error.
  - `YOUVERSION_FAKE=1` with `VERCEL_ENV=production` → fake ignored (uses fetch / no-key error).
- [ ] **Step 2: Run** `npx vitest run tests/unit/youversion.test.ts` → FAIL.
- [ ] **Step 3: Implement** `prepareQuotedBody`. Checks run in parallel (`Promise.all`); first not-found (in body order) wins over a generic failure. Fake: a passage is real if every verse number ≤ 176.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(quotes): check quotes with YouVersion before saving (#2)`.

### Task 3: Migration 15 — drop the old scripture columns

**Files:**
- Create: `supabase/migrations/20261207000015_scripture_quotes.sql`
- Create: `supabase/tests/12_scripture_quotes.test.sql`
- Modify: `src/lib/database.types.ts` (regenerate)

**Interfaces:**
- Produces RPCs: `create_reading_post(group_ids uuid[], to_global boolean, body text, read_ref text default null) returns setof public.posts`; `edit_post(id uuid, title text, body text) returns void`. View `feed_posts` without `verse_ref`/`verse_text`.

- [ ] **Step 1: Write the pgTAP test** (follow `00_helpers` conventions, `t_` usernames, UTC date):
  - `hasnt_column('public','posts','verse_ref')`, same for `verse_text`; `hasnt_column` on `feed_posts` for both.
  - `has_function('public','create_reading_post', array['uuid[]','boolean','text','text'])` and `hasnt_function` for the old 6-arg signature; same for `edit_post` 3-arg vs old 5-arg.
  - a reading post with empty body → `throws_ok` (check constraint violation, `23514`).
  - a reading post with body `'see @JHN.3.16'` → `lives_ok`; `edit_post` on it with body `''` → throws.
- [ ] **Step 2: Run** `npx supabase test db` → new file FAILS.
- [ ] **Step 3: Write the migration**, in this order:
  1. `drop view public.feed_posts;` (columns can't be removed with `create or replace`).
  2. `drop function public.create_reading_post(uuid[], boolean, text, text, text, text);` and `drop function public.edit_post(uuid, text, text, text, text);`
  3. `alter table public.posts drop constraint reading_shape;` then drop both columns, then add `reading_shape` back as `check (kind <> 'reading' or (reading_date is not null and reference is not null and title is null and nullif(trim(body), '') is not null)) not valid`.
  4. Recreate `feed_posts` exactly as in `20261123000007_hardening.sql:75-100` minus the two verse lines; re-apply `revoke all … from anon; grant select … to authenticated` (see `20261123000003_posts.sql:167-168`).
  5. Recreate `create_reading_post` from `20261203000014_log_read.sql:43-87` without the verse params/columns; `edit_post` from `20261123000007_hardening.sql:150-166` without them; `report_content` from `20261123000007_hardening.sql` with snapshot `concat_ws(E'\n', p.title, p.body)`.
  6. revoke/grant for both new signatures.
- [ ] **Step 4: Run** `npx supabase db reset && npx supabase test db` → all pass (incl. test 10).
- [ ] **Step 5: Regenerate types** `npx supabase gen types typescript --local > src/lib/database.types.ts`, then `npx prettier --write src/lib/database.types.ts`. `npx tsc --noEmit` will now fail where the app uses verse fields — that's Task 4.
- [ ] **Step 6: Commit** `feat(db): drop typed scripture columns for @ quotes (#2)` (types included).

### Task 4: Saving posts with quotes

**Files:**
- Modify: `src/lib/validation.ts` (drop `verseRef`/`verseText`; `readingPostSchema.body` required: `z.string().trim().min(1, "Write a reflection first.").max(1000)`)
- Modify: `src/app/(app)/actions.ts` (`createReadingPostAction`, `createGeneralPostAction`, `editPostAction`)
- Modify: `src/components/PostComposer.tsx`, `src/components/ReadToday.tsx:298-311`, `src/components/ContentMenu.tsx` (+ its `verseRef/verseText` props), `src/components/PostCard.tsx:64-65`
- Test: `tests/unit/validation.test.ts`

**Interfaces:**
- Consumes: `prepareQuotedBody` (Task 2), `toEditable` (Task 1), RPC signatures (Task 3).

- [ ] **Step 1: Update tests**: replace "needs a reflection or a verse" with "reading post needs a reflection" (`{ body: "", readRef: "Psalm 23" }` fails with `Write a reflection first.`); delete the verse-text-length test.
- [ ] **Step 2: Run** `npx vitest run tests/unit/validation.test.ts` → FAIL.
- [ ] **Step 3: Implement**:
  - Each action: after schema parse, `const prepared = await prepareQuotedBody(body); if ("error" in prepared) return { error: prepared.error };` then send `prepared.body`. Edit of a general post also runs it on the body.
  - Remove verse params from the RPC calls.
  - Remove the Scripture inputs from the three forms. Reflection/body fields get hint `Quote a passage with @, like @john3:16.` (via `Field hint` where the form uses `Field`; in `ContentMenu` a `<p className="text-muted text-xs">` under the textarea).
  - `ContentMenu` edit textarea `defaultValue={toEditable(target.body ?? "")}`.
  - On an error the forms must keep the typed text (they reset only on `ok` — confirm `ReadToday` does the same).
- [ ] **Step 4: Verify** `npx vitest run && npx tsc --noEmit && npx eslint .` → all pass.
- [ ] **Step 5: Commit** `feat(posts): quote passages with @ when posting and editing (#2)`.

### Task 5: Showing quotes and the YouVersion pop-up

**Files:**
- Run: `npm install --save-exact @youversion/platform-react-ui@3.0.0`
- Create: `src/components/QuotedText.tsx` (`"use client"`)
- Create: `src/components/PassageCard.tsx` (`"use client"`, default export, loaded with `next/dynamic` `{ ssr: false }`)
- Modify: `src/components/PostCard.tsx:84-93` (remove the verse blockquote/ref lines; render body via `QuotedText`)

**Interfaces:**
- Consumes: `splitQuoted`, `NIV_VERSION_ID` (Task 1).
- Produces: `export function QuotedText({ text }: { text: string })`; `export default function PassageCard({ id }: { id: string })`.

- [ ] **Step 1: Implement `QuotedText`**: renders `splitQuoted(text)` inside the existing `<p className="leading-relaxed whitespace-pre-wrap">`. Each quote is a `<button type="button">` with the label, highlighter style (`mark`-like yellow underline using `sun-*` tokens, `rem` padding), `aria-haspopup="dialog"`, `aria-expanded`. Clicking opens a popover anchored below it (use the existing `Dialog` pattern only if it can anchor; otherwise a positioned `div role="dialog" aria-label={label}` closed by Escape and outside click). One open at a time per `QuotedText`. Inside: `<PassageCard id={id} />`.
- [ ] **Step 2: Implement `PassageCard`**: if `process.env.NEXT_PUBLIC_YOUVERSION_APP_KEY` is empty, render `<p>The Bible card isn't set up.</p>`. Else `<YouVersionProvider appKey={key} theme={theme} permittedVersionIds={[NIV_VERSION_ID]}><BibleCard reference={id} defaultVersionId={NIV_VERSION_ID} showVersionPicker={false} /></YouVersionProvider>`, with `theme` from `document.documentElement.dataset.theme` (`"dark"`/`"light"`). Check prop names against the package's `.d.ts` after install and adjust; keep the meaning (NIV only, no picker, OneJoy's mode).
- [ ] **Step 3: Verify in the browser** (`npx supabase start`; dev with local Supabase overrides from HANDOFF.md and the real key): post `Struck by @john11:6 and @ps46:10`; both links show; clicking opens the NIV card with the copyright line; Escape closes; dark mode, phone 375×812, text size 150% — no overflow.
- [ ] **Step 4: Verify** `npm run format:check && npx tsc --noEmit && npx eslint . && npx vitest run && npm run build` → pass.
- [ ] **Step 5: Commit** `feat(posts): quotes open YouVersion's NIV card (#2)`.

### Task 6: End-to-end check

**Files:**
- Modify: `playwright.config.ts` (`webServer.env: { YOUVERSION_FAKE: "1" }`)
- Modify: `.github/workflows/ci.yml` (append `YOUVERSION_FAKE=1\n` to the `.env.local` the e2e job writes)
- Create: `tests/e2e/scripture-quotes.spec.ts`

- [ ] **Step 1: Write the spec** (sign up a fresh user as `smoke.spec.ts` does; scope to `getByRole("main")`):
  - Log Read, share a reflection `Struck by @john3:16` → the post shows a button named `John 3:16`; clicking it shows a `dialog` named `John 3:16`; Escape hides it. Don't assert the card's text.
  - Share `Bad @john3:177` → error `We couldn't find John 3:177.` is visible and the reflection box still contains the text.
- [ ] **Step 2: Run** with local overrides: `npx playwright test tests/e2e/scripture-quotes.spec.ts` (stop any running dev server first so `YOUVERSION_FAKE` applies) → PASS; then the full suite → PASS.
- [ ] **Step 3: Commit** `test(e2e): @ quotes link and reject bad passages (#2)`.

### Task 7: Hand-off notes

- [ ] Update `HANDOFF.md`: migration 15, `NEXT_PUBLIC_YOUVERSION_APP_KEY` must be set in Vercel before merge, the CSP note (allow `api.youversion.com`, `cdn.youversion.com`, Google Fonts, inline styles) on the security-headers idea, and test counts. Commit `docs: handoff for @ quotes (#2)`.
