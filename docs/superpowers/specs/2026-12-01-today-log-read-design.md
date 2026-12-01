# Today: Log Read, the global thread, and reading comfort

Closes #43. Date: 2026-12-01.

## Why

There's no longer one chapter for everyone (#43). Today should be about *your* reading: one obvious
thing to press, reachable with a thumb on a phone, and a heading that celebrates what you read. The
global thread becomes a place where everyone shares what stood out, kept small and good: one post per
person per day there, and past days keep only what people prayed over most. Readers with poor eyesight
on wide screens should be able to enlarge the text without the page breaking.

## Goals

1. **Log Read.** A big yellow primary button, the first thing you notice, within thumb reach on a phone.
   One tap counts the day.
2. **What you read.** Logging opens the box with "What you read" focused and pre-filled with your likely
   next chapter. Saving it puts that chapter in the big heading and ticks it on Your Bible.
3. **The heading animates.** The chapter you read highlights left to right, the same yellow sweep the app
   already uses for "stood out". The date stays above it.
4. **A smaller reflection button** beside (desktop) or below (phone) Log Read, clearly secondary.
5. **Share to several streams at once.** A dropdown with tick boxes: Global thread and each of your groups
   (private ones too).
6. **Global thread**, named exactly that. One global reflection per person per day.
7. **Past days of the global thread** show only that day's 30 most-prayed posts.
8. **Remove scheduling.** The admin Schedule page, the reading plan and every "today's chapter" mention go.
   Moderation stays exactly as it is.
9. **Sidebar collapse.** A small arrow shrinks the desktop sidebar to its thumb-index tabs; it remembers.
10. **Text size.** A control that enlarges text; the reading column stays centred and wraps.

## Non-goals

- No change to moderation, reports, bans or denomination review.
- No new reaction types. "Most voted/reacted" means the 🙏 pray reaction, the only one there is.
- Nothing is deleted from the global thread. Older posts beyond the top 30 are hidden from the history
  page, not removed (they stay visible to their author and in groups they were shared to).
- No reading plans of any kind.

## Anti-goals

- Logging must never take more than one tap. Naming what you read is optional.
- "Undo" must never be the loud yellow button.
- Hover and focus styles must not stick on phones after a tap.

## Approach (chosen: A, "one tap, then name it")

- **A, chosen.** Tap counts the day; the box opens with "What you read" focused and pre-filled. Fastest for
  a thumb; if you close without naming anything, the heading says "You read today".
- B, a picker before logging: always gets a chapter, but two taps every day and awkward for reading that
  isn't chapters.
- C, a chapter only via a shared reflection: simplest, but the heading would rarely change.

## Design

### Today page (top to bottom)

```
 TUESDAY 1 DECEMBER                         (mono eyebrow: the date)
 John 10                                    (big Gilda heading)
 ─────────                                  before logging: your suggested next chapter, ink, no highlight
                                            after logging:  what you read, yellow sweep left → right
 Counts for anything you read.

 [ ★  Log Read                    ]  [ ✎ Reflect ]     desktop: side by side, Log Read ~3x wider
 [ ★  Log Read                    ]                    phone: full-width Log Read, sticky above the
 [ ✎ Write a reflection ]                              bottom nav until you've logged; small link below

 ┌ What stood out to you? ─────────────────────── × ┐
 │ What you read [ John 10 ]                        │
 │ Your reflection [                              ] │
 │ Scripture / Words of the verse (optional)        │
 │ Share to [ Global thread, Demo Fellowship ▾ ]    │
 │ [ Save ]  (saves what you read; shares if there  │
 │           is a reflection)                       │
 └──────────────────────────────────────────────────┘

 This week (ticks) · streak stats                      (moves below the hero, unchanged otherwise)

 Global thread                    ‹ Yesterday
 posts…
```

- **Heading states:**
  - Not logged: suggested next chapter in ink (no highlight), or "Today" if there's nothing to suggest.
  - Logged with a reading: that reading, highlighted with the left-to-right sweep (runs once, on the
    change; still under reduced motion).
  - Logged without one: "You read today", highlighted.
- **Suggested next chapter:** the next unread chapter of the book you marked most recently on Your Bible
  (`shelf.current`); if that book is finished, chapter 1 of the next book in canon order; with an empty
  shelf, nothing.
- **Log Read** keeps the saved rule: the same button toggles. Once logged it turns quiet (the existing
  soft style, not yellow) and reads "Undo Today’s Read". The open box keeps the existing X and the
  reflection toggle.
- **Button feel:** press squash (scale 0.97, 120 ms), a one-off star spin and a soft yellow ripple from the
  tap point on Log Read; hover lift 1 px on pointer devices only (Tailwind v4 `hover:` is already
  `@media (hover: hover)`); focus rings only with `:focus-visible`; after a pointer tap the button blurs
  so no ring or hover state sticks. All motion off under `prefers-reduced-motion`.
- **Saving "What you read":** the box's main button saves the reading on today's check-in. If it parses
  as a book and chapter(s) ("John 10", "Ps 23", "Romans 3-4"), those chapters are also ticked on Your
  Bible. If there is reflection text, it is also shared to the ticked streams.
- **Share to dropdown:** a button showing the chosen streams; opens a list of tick boxes: Global thread,
  then your groups (a lock icon on private ones). Default ticks: the existing default destination.
  Global is shown disabled with "You've shared globally today" once used.

### Global thread

- Heading on Today: "Global thread". Today: newest first, everyone's posts for today (up to 100, as now).
- Past days (`/global/[date]`): the 30 posts with the most pray reactions, ties newest first, heading
  "Global thread · Monday 30 November" with "Top 30 by prayers" beneath.
- One global reflection per person per day (by the poster's local date). Removing your own post does not
  free the slot (prevents post-delete-repost spam); a moderator removal does not either.

### Removing scheduling

- Delete `/admin/schedule`, its sidebar link, and every read of `reading_schedule` (Today, global history,
  `create_reading_post` fallback). Today's eyebrow drops "Day 009 of 419".
- Update the landing page, privacy copy and README.

### Sidebar collapse and text size

- **Collapse:** a chevron at the bottom of the yellow rail. Collapsed, the rail shows the star, the
  thumb-index codes (TDY, BIB, GRP, PRF, SET) with tooltips, and the avatar; the closest-to-finishing shelf
  hides. Stored in a cookie so the server renders the right width with no flash.
- **Text size:** Settings → Appearance and a compact "A− A A+" in the rail: 100 %, 115 %, 130 %, 150 %.
  Scales the root font size, cookie-stored; content columns are in `rem`/`ch` so they stay centred and
  wrap. Collapsing the sidebar pairs well with large text on widescreens.

## Database (one migration, PR 1)

- `check_ins.reading text check (char_length(reading) <= 60)`.
- `set_todays_reading(reading text)`: today only, requires today's check-in, '' clears it. Granted to
  authenticated only (the migration 13 pattern).
- `undo_check_in` unchanged (the row and its reading go together).
- `create_reading_post`: drop the schedule fallback; raise `global_once_a_day` when the caller already has
  a global reading post dated today (removed or not). Also a partial unique index on
  `posts (author_id, reading_date) where group_id is null and kind = 'reading'` so a race can't double-post.
- Scheduling: **drop exactly one table, `public.reading_schedule`** (419 rows on the live database, checked
  2026-12-01). Dropping it also removes its primary key and its two policies ("schedule readable",
  "site admins manage schedule"). Nothing else depends on it: no foreign keys, views or rules point at it,
  and the only function that reads it is `create_reading_post`, which this migration replaces first.
  There are no schedule RPCs; admins edited the table directly. Use a plain `drop table` (no `cascade`)
  so the migration fails loudly if anything unexpected still depends on it. No other table is touched.
- pgTAP tests 01, 03, 04 and 08 lose their `reading_schedule` setup and schedule assertions; 08's "falls
  back to the scheduled chapter" cases are replaced by "a reference is required".
- pgTAP: reading set/cleared/only today/only checked in; global once a day incl. after removal; anon can't
  call the new function (test 10 already guards that).

## PRs

1. **Today and #43** (this database migration): Log Read, what you read, heading animation, buttons,
   share dropdown, one-a-day global, scheduling removed, copy.
2. **Global thread history:** top 30 per past day.
3. **Sidebar collapse and text size.**

## Security suggestions (for discussion, not in these PRs)

1. **Turn on leaked-password protection** in Supabase Auth (checks new passwords against Have I Been
   Pwned). One toggle in the dashboard.
2. **CAPTCHA on sign-up and sign-in** (Cloudflare Turnstile is free and supported by Supabase Auth) to
   stop bot accounts filling the global thread.
3. **Two-factor sign-in for your admin account.** Site admins can see reports and approve denominations;
   Supabase supports TOTP MFA.
4. **Security headers** in `next.config.ts`: Content-Security-Policy, `frame-ancestors 'none'`
   (clickjacking), Referrer-Policy, Permissions-Policy. There are none today.
5. **Rate limits on writing:** posts, comments, reports and reactions per minute in the database, so one
   account can't flood groups (the global one-a-day rule covers only the global thread).
6. **Moderator audit log:** record who removed, banned or approved what and when, visible to site admins.
7. **Dependency and secret scanning in CI:** Dependabot, `npm audit` and GitHub secret scanning.
8. **Run Supabase's security advisor** after each migration (it flags missing RLS and risky grants).
9. **Point-in-time backups** on the hosted database before the public launch.

## Left to the builder

Exact copy, animation curves, component structure, test names, and how the reference parser handles
abbreviations (reuse `bookTab` codes and common short names).

## Decided (Jacob, 2026-12-01)

1. **No "Only me" stream.** The share dropdown offers the Global thread and your groups only.
2. **Delete the schedule data:** drop `reading_schedule` for good (see Database).
3. **Moderation stays;** only scheduling is removed.
