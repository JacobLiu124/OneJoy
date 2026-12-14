# Debates part 3: reminder emails

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When a team has 3 hours left and hasn't sent its point, everyone on that team gets one email saying so.

**Architecture:** The database decides who is due and keeps a list, checked each minute by its own timer. When someone is due, the timer calls a Supabase Edge Function, which takes the due reminders from the database, sends them through OneJoy's Gmail, and reports back. The function accepts no instructions from its caller, so calling it from outside can't send anything extra.

**Tech Stack:** Postgres 17, `pg_cron`, `pg_net`, Supabase Vault, a Supabase Edge Function (Deno, `npm:nodemailer` pinned to an exact version), Next.js 16.4, pgTAP, Vitest, Playwright, Mailpit (the local test inbox).

**Spec:** `docs/superpowers/specs/2026-12-14-debates-design.md`, section "Reminder email" and "How it's built".

**Branch:** `feat/debates-emails`, cut from `feat/debates-trolls`.

## What people get

```
From     OneJoy <onejoybible@gmail.com>
Subject  Your team has until 9:40 pm: Infants should be baptised.

         [OneJoy logo on yellow]

         3 hours left to answer

         It's your team's turn in "Infants should be baptised."

         Your team has until 9:40 pm on Wednesday 16 December (Auckland time).
         If no point is sent by then, the debate goes to the other side.

         [ Open the debate ]

         You're getting this because you're on the affirmative team.
         You can turn these emails off in Settings.
```

For closing statements the heading is "3 hours left for your closing statement" and the middle line says "If it isn't
sent by then, it's left blank. Nobody loses a debate over it."

In Settings, under **Reading**, people who can use debates see a new card:

```
Emails
[x] Email me when my team is running out of time in a debate
    One email each turn, when 3 hours are left and your team hasn't sent its point.
```

## Global Constraints

- One email per person per turn, when 3 hours are left and their side hasn't sent. A turn that an admin
  restarts or rolls back to is a new turn and can have its own reminder.
- The email names the debate, gives the time in the reader's own timezone and links to the debate. It never
  includes the draft, and doesn't say whether there is one.
- Same look as the sign-up and reset emails, in light and dark mail apps, with a plain-text version too.
- Free plans only. Gmail's 500 emails a day are shared with sign-up and reset emails.
- Security as in ADR 0002. Email addresses never reach the browser, the logs or the error text we store.
- The Gmail app password lives only in Supabase's Edge Function secrets, put there by Jacob. Never in git, chat
  or Vercel. `.env.local` points at the live project and isn't used for any of this.
- Nothing is sent until Jacob runs the last setup step, whatever has been merged.
- Respects the debates switch: while it's off, only people on the test list get reminders.

## Checked on 2026-12-14

- Supabase's limits page says functions can't use ports 25 and 587. Our Gmail setup uses 465, which isn't on
  that list. One forum post reports trouble with 465, so Task 0 tests it for real.
- Free-plan functions can run for 150 seconds. Ten emails a time fits easily.
- Merging to main also deploys functions named in `supabase/config.toml`. Values under `[edge_runtime.secrets]`
  could be sent to the live project with them, so local test values go in the git-ignored
  `supabase/functions/.env` instead.
- The live project has no Edge Functions yet. `pg_net` and Vault are available.

## Calls made in this plan

- **Its own timer, not the debates one.** A fault in sending email can never stop a debate moving on.
- **At most 300 reminders in any 24 hours.** The rest of Gmail's 500 is kept for sign-ups and password resets.
  The debates with the least time left go first.
- **Three tries, at least 5 minutes apart,** and never after the turn is over.
- **A very small chance of a duplicate.** If the function dies after Gmail accepts an email but before saying
  so, that person gets it twice. The other choice was sometimes never sending it.
- **Hidden debates keep their title out of the subject line,** because subjects show on lock screens. The
  title is still inside the email.
- **The setting is private.** Other people's settings can't be looked up, so it isn't stored on the profile.
- **Site admins are told if emails stop.** If the Gmail password is cancelled, nobody would notice until teams
  started losing debates. A line on the Moderation page says so.
- **No email for:** the demo account, people who haven't confirmed their address, and people banned from the
  site (they can't write anyway). Muted people do get them, because they can finish debates they're in.

## Review Focus

- The team sends its point in the minute between being listed and being emailed: no email goes out.
- An admin restarts the debate after a reminder went out for turn 1: the new turn 1 still gets its own.
- Gmail refuses one address in a batch: the others are still sent, and only the refused one is tried again.
- The statement contains `<`, `&`, quotes, a line break or a web address: it shows as plain words in the body
  and can't add headers to the email.
- Someone outside calls the function's address over and over: nothing is sent that wasn't due, and the reply
  gives away nothing about who was emailed.

## File Structure

| File | What it's for |
| --- | --- |
| `supabase/migrations/20261217000028_debate_reminders.sql` | The list, who's due, the timer, the setting, the health check |
| `supabase/tests/25_debate_reminders.test.sql` | Rules for all of that |
| `supabase/functions/debate-reminders/email.ts` | Builds subject, HTML and text. No Deno code, so Vitest can test it |
| `supabase/functions/debate-reminders/send.ts` | Sends a batch and reports each one. No Deno code either |
| `supabase/functions/debate-reminders/index.ts` | Connects the two to the database and Gmail |
| `supabase/functions/.env.example` | Names of the settings, with local test values |
| `supabase/config.toml` | Declares the function |
| `src/app/(app)/settings/page.tsx`, `forms.tsx`, `actions.ts` | The Emails card |
| `src/app/(app)/moderation/page.tsx`, `src/lib/debate-queries.ts` | The "emails have stopped" line |
| `tests/unit/reminder-email.test.ts`, `tests/e2e/debate-emails.spec.ts` | Email content; the whole path into a real inbox |
| `docs/launch/debates-switch.md`, `src/app/privacy/page.tsx` | Setup steps; what we send and keep |

---

### Task 0: Prove port 465 works on the live project

**Needs Jacob's yes before it's run**, because it puts a small temporary function on the live project. It holds no
password, sends nothing and touches no data.

- [ ] **Step 1:** Deploy `smtp-check`: it opens a TLS connection to `smtp.gmail.com:465`, reads the first line
  and returns only `{ "ok": true }` when that line starts with `220`, or `{ "ok": false }` after 10 seconds.
- [ ] **Step 2:** Call it three times. Expected: `{"ok":true}` each time.
- [ ] **Step 3:** Delete `smtp-check` and list the project's functions. Expected: none.

If it fails, only the "send" part of `index.ts` changes: Gmail can also be reached over ordinary HTTPS (the
Gmail API), which is free but takes Jacob about ten more minutes of setup. Stop and tell him before going on.
Tasks 1, 2 and 4 don't depend on the answer.

### Task 1: Who is due, and the setting

**Files:** Create the migration and `25_debate_reminders.test.sql`.

**Interfaces produced:**

- `debate_reminders(id uuid, debate_id, user_id, side text, turn_no int, deadline timestamptz, status text,
  attempts int, claimed_at, sent_at, error text, created_at)`, unique on `(debate_id, user_id, deadline)`. `status` is
  `waiting`, `sent`, `skipped` or `failed`. Both foreign keys cascade on delete.
- `debate_email_opt_outs(user_id)`.
- `queue_debate_reminders() returns int`: granted to nobody.
- `claim_debate_reminders() returns table (id uuid, email text, display_name text, timezone text, debate_id uuid,
  statement text, is_hidden boolean, side text, is_closing boolean, deadline timestamptz)`: `service_role` only.
- `finish_debate_reminder(id uuid, error text default null) returns void`: `service_role` only.
- `set_debate_emails(wanted boolean) returns void`, `my_debate_emails() returns boolean`: `authenticated`.

**Rules:**

- Due means: phase `running` or `closing`, `0 < deadline - now() <= 3 hours`, the side's turn (both sides in
  closing), and no point from that side for this turn that hasn't been taken down. This is the same test
  `my_tasks` uses for `your_turn`.
- `claim` locks with `for update skip locked`, takes at most 10, least time left first, and only rows with
  fewer than 3 attempts whose last claim is over 5 minutes old. It checks everything again (still due, still on
  the team, still wants emails, still allowed) and marks any that fail as `skipped`.
- `claim` returns nothing once 300 have been sent in the last 24 hours.
- `finish` with an error sets `failed` on the third attempt and `waiting` before that. It keeps the first 200
  characters, with anything that looks like an email address replaced by `[address]`.
- The nightly cleanup deletes rows older than 30 days.

- [ ] **Step 1: Write the failing tests.** With `tests.mk` and moved deadlines:
  - 3 h 01 min left → 0 queued; 3 h left → one for each person on the side whose turn it is, none for the other
  - queue run twice → still one each
  - a side that has sent → none; in closing, only the side that hasn't sent
  - a point that was taken down doesn't count as sent
  - restart, then 3 hours left again → a second reminder for the same person
  - someone who has left, been removed, opted out, is the demo account, is banned, or has no confirmed email →
    none; a muted person → one
  - switch off → none, except for people on the test list
  - queued, then the point is sent, then `claim` → 0 rows and status `skipped`
  - `claim` twice in a row → second is empty; after 5 minutes → returned again; after 3 attempts → never
  - 300 sent today → `claim` is empty
  - `finish(id, 'refused: hana@test.local')` → stored error has `[address]` and no address
  - `anon` and `authenticated` can't run `queue`, `claim` or `finish`, or read either table
  - `set_debate_emails(false)` then `my_debate_emails()` → false, for that person only; demo account → `forbidden`
  - deleting the account removes its rows
- [ ] **Step 2:** `npm run test:db`. Expected: file 25 fails because the functions don't exist.
- [ ] **Step 3:** Write the migration.
- [ ] **Step 4:** `npm run test:db`. Expected: all pass. Then `npm run db:types`.
- [ ] **Step 5:** Commit `feat(debates): work out who needs a reminder`.

### Task 2: The email itself

**Files:** Create `email.ts`, `tests/unit/reminder-email.test.ts`. Modify `tsconfig.json` and the ESLint ignores so
`supabase/functions/**/index.ts` (Deno code) isn't checked as part of the website.

**Interfaces produced:** `reminderEmail(r: Reminder, siteUrl: string, now?: Date): { subject: string; html: string;
text: string }`, where `Reminder` has exactly the columns `claim_debate_reminders` returns.

- [ ] **Step 1: Write the failing tests:**
  - deadline `2026-12-16T08:40:00Z`, `Pacific/Auckland` → subject `Your team has until 9:40 pm: Infants should be
    baptised.` and body "9:40 pm on Wednesday 16 December (Auckland time)"; same deadline in `America/New_York` →
    "3:40 am on Wednesday 16 December (New York time)"
  - heading says "3 hours left", "2 hours left" or "Less than an hour left", from the real time left when sent
  - an unknown timezone falls back to UTC instead of failing
  - hidden debate → subject `Your team has until 9:40 pm`, title in the body only
  - closing → the closing heading, "it's left blank", and no "goes to the other side"
  - statement `Is <b>"grace"</b> & works\r\nBcc: x@y.z enough?` → escaped in the HTML, one line in the subject
  - HTML has the logo with alt text, the link as a button and as a copyable address, the Settings link, and
    light and dark colours (the same checks `email-templates.test.ts` makes)
  - text version has the title, time, link and Settings link, and no HTML
- [ ] **Step 2:** `npx vitest run tests/unit/reminder-email.test.ts`. Expected: fails, no module.
- [ ] **Step 3:** Implement, taking the markup from `supabase/templates/recovery.html`.
- [ ] **Step 4:** Same command passes; `npm run typecheck`, `npm run lint` and `npm run build` pass.
- [ ] **Step 5:** Commit `feat(debates): reminder email`.

### Task 3: Sending it, every minute

**Files:** Create `send.ts`, `index.ts`, `supabase/functions/.env.example`, `tests/unit/send-reminders.test.ts`,
`tests/e2e/debate-emails.spec.ts`. Modify the migration, `config.toml`, `.github/workflows/ci.yml`.

**Interfaces:**

- Consumes: `claim_debate_reminders`, `finish_debate_reminder`, `reminderEmail`.
- Produces: `debate_reminders_tick()`, granted to nobody, run by a new cron job `debate-reminders` each minute. It
  queues, and if anything is waiting, calls `net.http_post` on `<project_url>/functions/v1/debate-reminders`. The
  address comes from a Vault secret called `project_url`. **With no such secret it does nothing at all**, which is
  what keeps it off until Jacob's last step, and keeps local databases from ever calling the live project.
- The function reads `SMTP_HOST` (default `smtp.gmail.com`), `SMTP_PORT` (default `465`), `GMAIL_USER`, `GMAIL_APP_PASSWORD`
  and `SITE_URL` (default `https://onejoybible.vercel.app`). It uses the secret key Supabase gives every function.
- `verify_jwt = false` in `config.toml`: the caller sends nothing secret and the function ignores the request body.
- It answers `{ "ok": true }` whether it sent any or none, and `{ "ok": false }` with status 500 if it isn't set up.
  Counts and errors go to the function's log, without addresses.
- `sendAll(reminders, send, finish): Promise<{ sent: number; failed: number }>` in `send.ts` sends one at a time and
  calls `finish` after each. One failure never stops the rest.

- [ ] **Step 1: Write the failing tests.** Unit, with a stand-in for `send`: the second of three addresses is
  refused → the first and third are finished without an error, the second with one; every send fails → all three
  are finished with the error. Browser: it sets `project_url` to the local address, puts a running debate
  2 h 59 min from its deadline, runs the tick, and reads Mailpit's API at `127.0.0.1:54324`:
  - both people on the side whose turn it is have one email each, and the other side has none
  - the link in the email opens the debate
  - running the tick again sends nothing more
  - ten calls to the function from outside add no emails
- [ ] **Step 2:** Run both. Expected: the unit test has no module, and no emails arrive in the browser test.
- [ ] **Step 3:** Implement. CI stops leaving `edge-runtime` out, and copies `.env.example` to `.env` before starting.
- [ ] **Step 4:** Run it again, then the full browser suite. Expected: all pass.
- [ ] **Step 5:** Commit `feat(debates): send reminders each minute`.

### Task 4: The setting, and knowing when it breaks

**Files:** Settings page, form and action; Moderation page and its query; add to the migration and both test files.

**Interfaces:**

- Consumes: `set_debate_emails`, `my_debate_emails`.
- Produces: `reminder_health() returns table (is_set_up boolean, unsent int)`, site admins only. `unsent` counts
  reminders from the last 24 hours that failed, or have waited over 20 minutes.

- [ ] **Step 1: Write the failing tests.** Database: a non-admin gets `forbidden`; one failed and one stuck for 21
  minutes → 2; sent and skipped ones don't count. Browser: turn the box off, reload, it's still off, and a due turn
  sends that person nothing; someone without debates doesn't see the card; on the demo account it's disabled; an
  admin sees "2 reminder emails couldn't be sent in the last day. Check that the Gmail app password still works."; with
  no `project_url`, "Reminder emails aren't set up yet."; with nothing wrong, neither line.
- [ ] **Step 2:** Run both. Expected: the new ones fail.
- [ ] **Step 3:** Implement. The checkbox saves as soon as it's clicked, shows "Saved", and goes back with a
  message if saving fails.
- [ ] **Step 4:** Both pass. Photograph Settings and Moderation at 320, 375, 768 and 1280 px, light and dark, and at
  150% text.
- [ ] **Step 5:** Commit `feat(debates): turn reminder emails off, and see when they stop`.

### Task 5: Privacy, setup steps and the last checks

- [ ] **Step 1:** Add a failing check to `launch-pages.spec.ts`: the privacy page says Gmail also sends debate
  reminders, that they can be turned off in Settings, and that we keep a record of which were sent for 30 days.
- [ ] **Step 2:** Update the privacy page and its date.
- [ ] **Step 3:** Add "Reminder emails" to `docs/launch/debates-switch.md`, before turning debates on. All of it comes after this
  part is merged, because merging is what puts the function on the live project:
  1. Do steps 1 and 2 of `dashboard-steps.md` if they aren't done (the Gmail account and its app password).
  2. Make a **second** app password named `OneJoy reminders`, so either can be cancelled without the other.
  3. Supabase → **Edge Functions** → **Secrets**: add `GMAIL_USER` and `GMAIL_APP_PASSWORD`.
  4. SQL Editor: `select vault.create_secret('https://kirtbkotyjqbkjwdxylw.supabase.co', 'project_url');`. This is
     the step that starts emails.
  5. Test it with two test accounts: start a debate, wait for it to begin,
     then run `update public.debates set deadline = now() + interval '2 hours 59 minutes' where statement = '…' and
     phase = 'running';`. The email should arrive within two minutes. Check it isn't in spam.
  6. How to stop all emails: delete that Vault secret.
- [ ] **Step 4:** Run everything: format, lint, types, unit, database, browser, build.
- [ ] **Step 5:** View the real email from Mailpit at phone and desktop width, light and dark.
- [ ] **Step 6:** Commit `docs: reminder emails`, then the whole-branch review.

## After this

Pull requests go up only when Jacob says so, in order: Former user, debates, troll protection, then this one.
Debates stay off until all are live and the test in step 5 above has worked.
