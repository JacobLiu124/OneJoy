# Today: Log Read (PR 1 of 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the shared daily chapter with "Log Read": one tap counts the day, you name what you read,
it animates into the heading and ticks Your Bible; share a reflection to several streams; one global post
a day; scheduling removed. Closes #43.

**Architecture:** One migration (14) adds `check_ins.reading` + `set_todays_reading`, rewrites
`create_reading_post` without the schedule, enforces one global reading post per day, and drops
`reading_schedule`. A pure `src/lib/reading.ts` parses readings and suggests the next chapter. Server
actions wire the two together; `ReadToday` and the Today page are rebuilt around them.

**Tech Stack:** Next.js 16 (App Router, `cacheComponents`), React 19, Tailwind v4, Supabase (Postgres,
RLS, pgTAP), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-01-today-log-read-design.md` (PR 1 section; PRs 2–3 are later plans).

## Global Constraints

- Branch `feat/43-log-read` from `main`. One commit per task. Push/PR only when Jacob says "ship it".
- The migration reaches the live database only with Jacob's explicit OK; push with `npx supabase db push --remote`.
- New functions: `revoke execute ... from public, anon; grant execute ... to authenticated;` (test 10 enforces).
- Drop exactly `public.reading_schedule`, with plain `drop table` (no `cascade`), after `create_reading_post` no longer reads it.
- Local dev/e2e always with `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH`.
- Button copy: "Log Read" → once logged "Undo Today’s Read" (quiet style, never yellow). Section heading exactly "Global thread".
- Readings ≤ 60 characters. Moderation untouched. No "Only me" stream.
- Tailwind yellow scale is `sun-*` (never `y-*`). Motion off under `prefers-reduced-motion`.

## Review Focus

1. **A reading that isn't a chapter** ("Mere Christianity ch. 3", "the Sermon on the Mount") is saved and shown in the heading, and ticks nothing. Test in Task 2 (`parseReading` returns null) and Task 3 (`logReadingAction` saves without calling `set_chapters_read`).
2. **Out-of-range chapters** ("John 25", "Jude 2", "Romans 15-20") never tick a chapter that doesn't exist: invalid single → null, ranges clamp to the book's last chapter. Task 2 tests.
3. **Undo after naming a reading** clears the heading back to the suggestion (the check-in row and its reading go together). pgTAP in Task 1; e2e in Task 6.
4. **Global already used today:** the dropdown shows Global disabled, and a direct RPC call still fails with `global_once_a_day`, even after deleting your own post. pgTAP in Task 1; component state in Task 4.
5. **Phone thumb reach:** at 375×812 the Log Read button is full width and its bottom edge sits above the bottom nav before logging. Task 6 e2e checks its bounding box.

---

### Task 1: Migration 14 and database tests

**Files:**
- Create: `supabase/migrations/20261203000014_log_read.sql`
- Create: `supabase/tests/11_log_read.test.sql`
- Modify: `supabase/tests/01_profiles_checkins.test.sql`, `03_posts.test.sql`, `04_moderation.test.sql`, `08_reading_ref.test.sql` (remove all `reading_schedule` setup and the two schedule-write and schedule-fallback assertions; fix `plan(n)` counts)
- Modify: `src/lib/database.types.ts` (regenerate), `src/lib/errors.ts`

**Interfaces:**
- Produces: column `check_ins.reading text null check (char_length(reading) <= 60)`; RPC `set_todays_reading(reading text) returns void` (raises `not_checked_in`, `reference_too_long`; `''` stores null); `create_reading_post(group_ids uuid[], to_global boolean, body text, verse_ref text, verse_text text, read_ref text)` same signature, now raises `no_reference` whenever `read_ref` is blank and `global_once_a_day` on a second global post; error code `global_once_a_day` → "You've already shared to the Global thread today."

- [ ] **Step 1: Write `11_log_read.test.sql`** (plan 9): set reading after check-in → stored; `''` → null; without check-in → `not_checked_in`; 61 chars → `reference_too_long`; only today's row changes (seed a yesterday row, assert its reading untouched); undo_check_in removes today's row (reading gone); first global post lives; second global post same day → `global_once_a_day`; after `delete_post` of the first, posting globally still → `global_once_a_day`; group posts on the same day still live.
- [ ] **Step 2: Run** `npx supabase test db` → FAIL (function does not exist).
- [ ] **Step 3: Write the migration** in this order: add column; `set_todays_reading` (security definer, `assert_can_write()`, `user_today(uid)`); `create or replace create_reading_post` = migration 10's body minus the schedule fallback, plus `if to_global and exists (select 1 from posts where author_id = uid and group_id is null and kind = 'reading' and reading_date = today) then raise exception 'global_once_a_day'`; `create unique index posts_one_global_reading_a_day on public.posts (author_id, reading_date) where group_id is null and kind = 'reading';`; grants; `drop table public.reading_schedule;`.
- [ ] **Step 4: Edit tests 01/03/04/08** as listed under Files; 08's fallback cases become "blank read_ref → `no_reference`".
- [ ] **Step 5: Run** `npx supabase db reset --local && npx supabase test db` → all pass (expect 132 − removed + 9).
- [ ] **Step 6: Regenerate types** `npx supabase gen types typescript --local > src/lib/database.types.ts`; add `global_once_a_day` to `errors.ts` (+ a case in `tests/unit/errors.test.ts`); `npx tsc --noEmit` will now fail on `reading_schedule` reads; that's fixed in Tasks 5–6, so commit with the type errors noted.
- [ ] **Step 7: Commit** `feat(db): log what you read on check-in, one global post a day, drop reading_schedule`.

### Task 2: Reading parser and next-chapter suggestion

**Files:**
- Create: `src/lib/reading.ts`, `tests/unit/reading.test.ts`

**Interfaces:**
- Consumes: `BOOKS`, `chapterLabel(book, chapter)` from `src/lib/books.ts`; `Shelf` from `src/lib/shelf.ts`.
- Produces: `parseReading(text: string): { book: string; chapters: number[] } | null`; `nextReading(shelf: Shelf): string | null`.

- [ ] **Step 1: Write tests:** `"John 10"` → John [10]; `"john 10"` and `"Jn 10"` → John [10]; `"Psalm 23"`, `"Ps 23"`, `"Psalms 23"` → Psalms [23]; `"Romans 3-4"` and `"Romans 3–4"` → [3,4]; `"Romans 15-20"` → [15,16]; `"1 John 2"`, `"1john 2"` → 1 John [2]; `"Song of Songs 2"` → Song of Solomon [2]; `"John 3:16"` → John [3]; `"Jude 1"` → Jude [1]; `"John 25"`, `"Jude 2"`, `"Mere Christianity ch. 3"`, `""` → null. `nextReading`: empty shelf → null; current John with 1–9 read → "John 10"; current John finished → "Acts 1"; current Revelation finished → null; Psalms 22 next → "Psalm 23" (uses `chapterLabel`).
- [ ] **Step 2: Run** `npx vitest run tests/unit/reading.test.ts` → FAIL.
- [ ] **Step 3: Implement.** Match book by case-insensitive name, then a small alias map (bookTab codes plus Jn, Ps, Psalm, Song of Songs, Rom, Gen, Matt, Rev); leading number may touch the name ("1john"). Ranges clamp to the book's chapter count; a start beyond it → null. Next-chapter: first unread chapter in `shelf.current`, else chapter 1 of the next book in canon order.
- [ ] **Step 4: Run** → PASS. **Step 5: Commit** `feat(reading): parse what you read and suggest the next chapter`.

### Task 3: Server actions

**Files:**
- Modify: `src/app/(app)/actions.ts`, `src/lib/validation.ts`, `tests/unit/validation.test.ts`

**Interfaces:**
- Consumes: `parseReading` (Task 2); RPCs from Task 1; `set_chapters_read(book, chapters, is_read)`.
- Produces: `logReadingAction(reading: string): Promise<ActionResult>` — calls `check_in`, `set_todays_reading`, then `set_chapters_read(book, chapters, true)` only when `parseReading` succeeds. `createReadingPostAction` now reads every `destination` form value (`form.getAll("destination")`), `"global"` → `to_global`, the rest → `group_ids`; none → error "Pick where to share it."; it also calls `logReadingAction`'s logic so sharing saves the reading. `readingPostSchema.readRef` becomes required: "Add what you read, like Psalm 23."

- [ ] **Step 1: Tests** in `validation.test.ts`: blank `readRef` fails with that message; body or verseText still required.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** both actions (reuse `runAction`). **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(today): save what you read and share to several streams`.

### Task 4: Log Read and the reflection box

**Files:**
- Modify: `src/components/ReadToday.tsx`, `src/app/globals.css`
- Create: `src/components/ShareTo.tsx`

**Interfaces:**
- Consumes: `logReadingAction`, `createReadingPostAction`, `checkInAction`, `undoCheckInAction` (Task 3).
- Produces: `ReadToday` props `{ checkedIn: boolean; reading: string | null; suggestion: string | null; readOnly: boolean; groups: GroupOption[]; defaultDestination: string; sharedGlobalToday: boolean }`. `ShareTo` props `{ groups: (GroupOption & { private: boolean })[]; defaults: string[]; globalUsed: boolean }`, renders hidden `destination` inputs for the ticked values.

- [ ] **Step 1: Log Read button:** primary sun gradient, `min-h-16`, full width under `sm`, `sm:w-auto sm:px-10`; under `sm` and before logging, `sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10`. Pressed: `active:scale-[.97]` 120 ms; a ripple span positioned at the pointer (`@keyframes ripple`, 500 ms, soft yellow); star rotates once on log. After a pointer tap call `currentTarget.blur()` (only when `e.detail > 0`, so keyboard focus stays). Focus rings `focus-visible:` only. Logged: `variant="secondary"`, "Undo Today’s Read".
- [ ] **Step 2: Reflection toggle** becomes a small ghost button ("Write a reflection" / "Hide reflection", `min-h-11 text-sm`) beside Log Read on `sm+`, below it on phones.
- [ ] **Step 3: The box:** logging opens it with "What you read" focused and pre-filled with `reading ?? suggestion ?? ""`. Primary button "Save" when the reflection is empty, "Save and share" when it has text; Save calls `logReadingAction`, Save and share calls `createReadingPostAction`. Keep the X and the existing open/close transition.
- [ ] **Step 4: `ShareTo`:** a button listing the ticked streams ("Global thread, Demo Fellowship"); opens a popover list of checkboxes (Global thread first, then groups, `Lock` icon on private); Escape/click-outside closes; when `globalUsed`, Global is disabled with "You've shared globally today".
- [ ] **Step 5: Verify** `npx tsc --noEmit && npx eslint src` clean for these files. **Step 6: Commit** `feat(today): Log Read button, reading box and share dropdown`.

### Task 5: Today page and the heading

**Files:**
- Modify: `src/app/(app)/today/page.tsx`, `src/app/(app)/global/[date]/page.tsx`, `src/components/PostCard.tsx` (if `showReference` logic needs the chapter)

**Interfaces:**
- Consumes: `ReadToday` (Task 4), `nextReading` (Task 2), `getShelf()` from `src/lib/queries.ts`.

- [ ] **Step 1: Queries:** `getMyGroups` also selects `groups.visibility` and returns `visibility: "public" | "private"`; pass `private: visibility === "private"` to `ShareTo`. Drop `reading_schedule` and the two unused book/chapter queries; select `local_date, created_at, reading` from `check_ins`; fetch `getShelf()`; `sharedGlobalToday` = any of my global reading posts dated today.
- [ ] **Step 2: Layout:** eyebrow = `formatDay(today)` only; heading per spec states, with the logged state rendered as `<span className="mark mark-pending">` and a tiny client wrapper that removes `mark-pending` after mount, so the sweep runs left to right on each new reading (key the span by the reading). Not logged: suggestion in ink, or "Today". Logged without a reading: "You read today". Then ReadToday, then the week/streak section, then "Global thread" with ‹ Yesterday. Every post shows its reference.
- [ ] **Step 3: `global/[date]`:** remove the schedule query and "Everyone on …" heading → "Global thread · {day}".
- [ ] **Step 4: Verify** `npx tsc --noEmit` passes. **Step 5: Commit** `feat(today): your reading in the heading, Global thread`.

### Task 6: Remove scheduling, copy, e2e

**Files:**
- Delete: `src/app/(app)/admin/schedule/` (page and actions)
- Modify: `src/app/(app)/layout.tsx` (Schedule link and `CalendarDays` import), `src/app/page.tsx`, the privacy page, `README.md`, `tests/e2e/smoke.spec.ts`

- [ ] **Step 1:** Delete the admin schedule route and link; rewrite landing/privacy/README lines that mention one shared chapter (each person logs what they read; the Global thread shows what everyone shares).
- [ ] **Step 2: E2E:** daily loop becomes: Log Read → box open with "What you read" focused → type "John 3" → Save → heading shows "John 3", Your Bible shows John 3 read → Undo Today’s Read → heading back to the suggestion. Share flow ticks Global + a group, posts; a second global share shows Global disabled. Mobile (375×812): Log Read bounding box is full width and above the bottom nav.
- [ ] **Step 3: Full verification:** `npm run format:check && npx tsc --noEmit && npx eslint . && npx vitest run && npx supabase test db`, then the Playwright suite with the local env overrides → all green. Check light/dark, desktop and phone in the browser pane.
- [ ] **Step 4: Commit** `feat(today): remove scheduling; copy and tests for Log Read`.
