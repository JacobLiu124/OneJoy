# Scripture quotes with @ (issue #2)

Milestone: **v0.4 Scripture quotations**. Written 2026-12-07.

## Why

People want to point at a specific passage *inside what they're saying*, and be sure it's a real one.
Today a post has two separate boxes (a reference and text typed from your Bible); nothing checks the
reference and the passage sits apart from the reflection. The quote should be intentional, checked,
and readable in one tap, without OneJoy storing Bible text.

## What it does

- In a reflection or post, a passage is quoted by starting it with **@**: `@john3:16`, `@JHN3:16`,
  `@Psalm 23`, `@rom8:28-30`. Case and spaces don't matter; full book names, common short names and
  USFM codes all work.
- **Without @ it's plain text.** "john 3:16" is never turned into anything.
- Before a post is saved, every @ passage is checked against YouVersion. If any is not real, nothing is
  saved and the error names it: *"We couldn't find John 3:99."*
- In the post, each quote shows as a highlighted link with its readable name (` John 3:16 `). Tapping
  or clicking it opens a pop-up with **YouVersion's own Bible card** (NIV), which fetches the text live
  and shows the copyright line. Closing it leaves no text behind.
- Bible text is never stored in OneJoy; only the reference is.

## Decisions (Jacob)

- @ is required; anything without it stays plain text.
- Tapping a quote opens a pop-up, not a link out.
- Use YouVersion's ready-made card as-is (its look, not Margin Notes).
- **NIV** for everyone. No translation setting.
- Existing posts are test filler: drop the old Scripture boxes and their columns, no data kept.
- Approach **A**: quotes live inside the post text, tidied to a standard form; no separate list of passages.

## Approaches considered

- **A. Quotes stay in the text (chosen).** On save `@jhn3:16` becomes `@JHN.3.16` in the body; the post
  turns each token into a link when shown. No new columns; what's saved is what's shown. Searching
  "posts that quote John 3" means searching text.
- **B. Also store a `passages` list per post.** One more schema change; lets later features (debate) find
  posts by passage. Deferred: it can be back-filled from the text whenever it's needed.
- (Rejected earlier) Scanning plain text for references without @: accidental links and fuzzy errors.
- (Rejected earlier) Linking out to bible.com: leaves the app, and YouVersion doesn't document a passage
  URL format. Building our own card: Jacob prefers YouVersion's.

## Goals / non-goals / anti-goals

- Goals: intentional quotes; every quote is real; one tap to read it; NIV via YouVersion; works on phone
  and desktop, light and dark, at every text size.
- Non-goals: choosing a translation; autocomplete or a passage picker while typing; quotes in comments;
  ranges across chapters; finding posts by passage.
- Anti-goals: storing Bible text in our database; turning ordinary words into links; a post saved with a
  broken quote; the YouVersion key leaking somewhere it can be used beyond what YouVersion intends.

## How it works

### Reference syntax (`src/lib/quotes.ts`, pure, unit-tested)

- A token starts with `@`, then a book, then a chapter, then optionally `:verse` or `:verse-verse`.
  Spaces between book and chapter are allowed (`@Psalm 23`, `@1 john 4:8`); the token ends at the last
  digit.
- Book is matched case-insensitively against: full names (from `src/lib/books.ts`), the 3-character
  USFM codes (`JHN`, `1CO`, `PSA`), and common short names (`jn`, `rom`, `ps`, `1cor`…). Numbered books
  accept `1john`, `1 john`, `1jn`, `1JN`.
- Accepted forms → stored USFM passage ID:
  - chapter: `@john3` → `@JHN.3`
  - verse: `@john3:16` → `@JHN.3.16`
  - range in one chapter: `@john3:16-18` → `@JHN.3.16-18`
- Errors (each names the token as typed):
  - unknown book → "We don't know the book in @xyz3:1."
  - chapter beyond the book's count (we already know chapter counts) → "John has 21 chapters."
  - cross-chapter range (`@rom3:21-4:2`) → "Quote one chapter at a time."
  - backwards range (`@john3:18-16`) → "That range runs backwards."
- An `@` not followed by something book-like (e.g. an email address, "@ 7pm") is left as plain text,
  not an error. Only a token whose book matches *and* has a chapter is a quote; a book-like token that
  fails a rule is an error.
- Display name from the ID: `JHN.3.16-18` → "John 3:16–18", using the app's book names.

### Saving (server actions)

- `createReadingPostAction`, `createGeneralPostAction` and `editPostAction` parse the body, normalise
  quotes to `@USFM` tokens, then check each distinct passage with YouVersion on the server:
  `GET https://api.youversion.com/v1/bibles/{NIV_ID}/passages/{id}` with header `X-YVP-App-Key`.
  - 200 → fine. 404 → "We couldn't find John 3:99." Nothing is saved.
  - Any other failure (401/403/429/5xx/network) → a friendly "We couldn't check your quote right now,
    try again in a moment." Nothing is saved.
  - Check at most **5 quotes per post** (more → "Up to 5 quotes per post.").
- The tidied body is what gets saved. Body limits stay as they are.

### Showing (`PostCard`)

- The body is rendered as text with `@USFM` tokens turned into buttons labelled with the readable name
  (highlighter style). Everything else stays plain text exactly as today (`whitespace-pre-wrap`).
- Clicking a quote opens a popover anchored to it containing YouVersion's `BibleCard` with
  `reference={id}` and NIV as the version. Escape or clicking outside closes it. Only one open at a time.
- The YouVersion React package is loaded only when a quote is first opened (lazy import), so pages
  without quotes pay nothing.
- `YouVersionProvider` gets the app key, the theme matching OneJoy's light/dark mode, and
  `permittedVersionIds=[NIV_ID]` so the card can't be switched to other versions.

### Removing the old Scripture fields

- Composer (`PostComposer`), Today's share box (`ReadToday`) and the edit dialog (`ContentMenu`) lose the
  Scripture and Scripture-text inputs; the reflection hint mentions @ ("Quote a passage with @, like
  @john3:16").
- Validation: a reading post now needs a body (it was "body or scripture text").
- *(Builder's call)* Old posts are left in place, nothing is deleted: the new "reading post needs a body"
  check is added `NOT VALID`, so it applies to new and edited rows only and old scripture-only filler
  posts don't block the migration (they simply show no text).
- *(Builder's call)* Editing a post turns stored tokens back into a readable form (`@JHN.3.16` →
  `@John3:16`) in the edit box; the parser also accepts the stored `@JHN.3.16` form, so either round-trips.
- Range form: YouVersion's API documents `JHN.3.16-18` (short form) for a range within a chapter, so
  that is what's stored and sent.
- Migration **15**: drop `posts.verse_ref` and `posts.verse_text`, update the body check, the posts view,
  and the RPCs that take or return them (`create_reading_post`, edit RPCs). New/changed functions keep
  the "revoke from public, anon; grant to authenticated" rule. Regenerate `database.types.ts`.
- Reaches the live database only with Jacob's OK, pushed straight after the merge (old code writes the
  columns being dropped).

### Configuration

- `NEXT_PUBLIC_YOUVERSION_APP_KEY` (the card runs in the browser, so the key is public by design, as in
  YouVersion's own examples) and `YOUVERSION_NIV_ID`-style constant for the NIV version id. Jacob sets the
  key in Vercel and `.env.local`; the key is never committed.
- *(Builder's call)* If the key is missing, quotes still render as links and the pop-up says the Bible
  card isn't set up. Saving a post with quotes and no key fails with "Quotes aren't set up yet", except
  when `YOUVERSION_FAKE=1`, which is honoured only outside Vercel production (`VERCEL_ENV !==
  "production"`), for local dev, e2e and CI. In fake mode a passage is "real" if its book and chapter
  are valid and verse numbers are at most 176.

## Constraints

- NIV is licensed for Jacob's app (confirmed 2026-12-07): **version id `111`** ("New International
  Version 2011", abbreviation NIV11). Checked with the key: `JHN.3.16`, `JHN.3.16-18` and `PSA.23` return
  200; `JHN.3.99` and the cross-chapter `JHN.14.31-15.2` return 404.
- `@youversion/platform-react-ui@3.0.0` needs React 19.1+ (we have 19.3) and the browser Popover API.
  Its components use Shadow DOM, so app CSS can't style them.
- Future security headers (CSP) must allow api.youversion.com, cdn.youversion.com and Google Fonts, and
  inline styles the SDK injects. Note this on the security-headers idea.
- Text size: the link label uses `rem`; the card itself is YouVersion's.

## Testing

- Unit (Vitest): parsing and normalising every accepted form, every error, plain-text cases (emails,
  "@ 7pm", no @), display names, and the save-time check with YouVersion mocked (200, 404, 403, 429,
  network error).
- pgTAP: columns gone; reading post needs a body; RPC permissions unchanged.
- e2e (Playwright): post with `@john3:16` shows a "John 3:16" link; clicking it opens a dialog; a bad
  quote shows the error and nothing is posted. YouVersion is not called from e2e: the server check is
  replaced by a fake when `YOUVERSION_FAKE=1` (local/CI only), and the card's contents aren't asserted.

## Left to the builder

- Exact short-name list for books, popover component details, and file layout beyond `src/lib/quotes.ts`.
- How the fake YouVersion check is wired for e2e, as long as production can never use it.
