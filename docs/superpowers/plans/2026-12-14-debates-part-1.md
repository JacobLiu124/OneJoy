# Debates Part 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** People on the test list can create, join, argue and finish a debate, and the Inbox on Today tells them when they're needed. Everyone else sees nothing new.

**Architecture:** All rules live in Postgres: private tables, read through views, written through checked functions. Each debate stores its turn and deadline, one internal function moves it on, and `pg_cron` calls that every minute. "Needs you" in the Inbox is worked out from the debates' current state, so it can't go stale; only updates are stored.

**Tech Stack:** Supabase Postgres 17 (`pg_cron`, `pg_trgm`), pgTAP, Next.js 16.4 App Router, Tailwind v4, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-14-debates-design.md`

**Not in this plan:** part 2 (votes, reports, probation, rollback, privacy and terms) and part 3 (reminder emails). Each gets its own plan once this one is built, because both build on these tables. Debates can't be switched on for everyone until all three are live.

## Global Constraints

- Branch `feat/debates`, rebased on `main` after the Former user PR is merged. It needs that PR's `Avatar`, `AuthorName` and `keep_former_author()`.
- Push and open a PR only when Jacob says "ship it"; never merge. Merging applies migrations to the live database.
- Run everything against local Supabase. `.env.local` is the live project: override the URL and key, and never edit it.
- The Supabase secret key never goes in git, chat or Vercel.
- ADR 0002: RLS on every table, no client access to base tables, `security definer` functions with a fixed `search_path`, execute granted only to `authenticated`, and select-only views (revoke all first). Internal functions are granted to nobody. `debates_tick()` stays callable by `service_role` for tests.
- Load the `supabase:supabase-postgres-best-practices` skill before writing SQL, and read the matching guide in `node_modules/next/dist/docs/` before writing Next.js code.
- Limits: statement 150 characters, background 150 words, point and closing 500 words, comment 150 words, team size 1 to 4, start 1 to 7 days ahead, turns 12 or 24 hours, three unfinished debates per person.
- A word is what's left after trimming and splitting on `[\s ]+`, in both SQL and TypeScript. Character backstops: 1,500 for 150 words, 5,000 for 500 words.
- Error codes are short strings raised with `raise exception`, each with a message in `src/lib/errors.ts`.
- Light and dark; 320, 375, 768, 1024, 1280 and 1920 px; 100% and 150% text.
- The browser tests may add at most four accounts: local sign-ups are limited to 30 per five minutes.

## Review Focus

- YouVersion is down when a team sends with minutes left: the point goes out anyway. An outage must not lose a debate. (Task 7)
- Two teammates have the draft open: the second can't overwrite the first, and keeps what they typed. (Tasks 5 and 10)
- The approver's page is stale because the draft changed: nothing is sent, and they're shown the new text. (Task 5)
- The timer stops for a while: the next turn still gets its full time, and late answers are refused anyway. (Task 4)
- A debate made by testers while the switch is off: still invisible to everyone else after it's turned on. (Task 2)

## Files

| File                                                                 | Holds                                                      |
| -------------------------------------------------------------------- | ---------------------------------------------------------- |
| `supabase/migrations/20261215000020_debates_core.sql`                | switch, tables, read rules, views, creating and cancelling |
| `supabase/migrations/20261215000021_debates_teams.sql`               | joining, invites, captains, leaving                        |
| `supabase/migrations/20261215000022_debates_rounds.sql`              | clock, drafts, points, closing                             |
| `supabase/migrations/20261215000023_debates_comments_inbox.sql`      | comments, inbox, cleanup                                   |
| `supabase/seed.sql`                                                  | turns the switch on, locally and in CI only                |
| `src/lib/debates.ts`, `src/lib/words.ts`                             | pure wording, turn order and word counts                   |
| `src/lib/debate-queries.ts`, `src/app/(app)/debates/actions.ts`      | reads and Server Actions                                   |
| `src/app/(app)/debates/page.tsx`, `new/page.tsx`, `[id]/page.tsx`    | list, create, one debate                                   |
| `src/components/debates/*`                                           | pieces of those pages                                      |
| `src/components/Inbox.tsx`                                           | the Inbox on Today                                         |

---

### Task 1: Mockups for Jacob to approve

**Files:** Create `docs/design/debates/mockups.html`

- [ ] **Step 1:** Load `impeccable:impeccable` and `docs/design/README.md`. Draw, in the Margin Notes style and with realistic text (points near 500 words): the list, the create form, a running debate as a reader, the same debate as a team member with the draft box, a closed debate, and the Inbox on Today. Each at 375 and 1280 px, in light and dark.
- [ ] **Step 2:** Check that the two sides are told apart by label and position as well as colour, that points have a comfortable line length (65 to 75 characters), and that a reader can skip a long point.
- [ ] **Step 3:** Commit, show Jacob, and wait for approval. **Tasks 2 to 8 don't depend on this. Tasks 9 to 12 must not start without it.**

### Task 2: The switch, the tables and creating a debate

**Files:** Create `20261215000020_debates_core.sql`, `supabase/seed.sql`, `supabase/tests/16_debates_core.test.sql`; modify `src/lib/errors.ts`

**Interfaces (produces):**

- Tables, all RLS on with no client access:
  - `app_switches(name text pk, is_on boolean)` with row `('debates', false)`; `debate_testers(user_id pk)`
  - `debates(id, owner_id null, statement, background, owner_side, team_size, starts_at, turn_hours, is_private, is_hidden, phase, turn_no, deadline, outcome, declined_count, is_test, created_at, closed_at)`
    - `phase`: `upcoming | running | closing | closed | cancelled`
    - `outcome`: `no_opponent | affirmative_won | negative_won | completed | no_winner`
    - side values everywhere: `affirmative | negative`
  - `debate_members(debate_id, user_id, side, role 'captain'|'member', joined_at, left_at)`, primary key `(debate_id, user_id)`
  - `debate_requests(id, debate_id, user_id, side, kind 'join'|'call_out'|'invite', as_captain, reason, status 'pending'|'accepted'|'declined'|'withdrawn', created_at)`, unique on `(debate_id, user_id) where status = 'pending'`
- `debates_on(uid uuid) returns boolean` (internal): the switch is on, or uid is a tester
- `assert_can_debate() returns uuid` (internal): `assert_can_write()`, then `debates_off` unless `debates_on`, then `banned` or `muted` from `global_restriction`
- `can_read_debate(did uuid, uid uuid) returns boolean` (internal) and `i_can_read_debate(did uuid)` for views
- `i_can_use_debates() returns boolean`, granted to clients, so the app knows whether to show the tab
- `word_count(t text) returns int`
- `create_debate(statement text, background text, owner_side text, team_size int, starts_at timestamptz, turn_hours int, is_private boolean, is_hidden boolean) returns uuid`
- `cancel_debate(id uuid)`; `similar_debates(statement text) returns table (id uuid, statement text, phase text)`
- Views `debate_list` (all `debates` columns plus owner name and username, seats filled per side, `my_side`, `my_role`) and `debate_people`

**Rules:** `is_test` is set when the switch is off at creation, and only testers can read such debates, ever. A hidden debate is readable by anyone with a `debate_members` row (even after leaving) or a pending or accepted request. `is_hidden` requires `is_private`. Cancelled debates are read by nobody. The start may be up to 10 minutes under one day ahead, so a slowly filled form isn't refused. Count unfinished debates under `pg_advisory_xact_lock(hashtextextended(uid::text, 0))`.

- [ ] **Step 1: Write the failing tests**, one assertion per line here:
  - switch off: `create_debate` throws `debates_off` and `debate_list` is empty; the same user as a tester succeeds
  - a tester's debate stays invisible to a non-tester after the switch goes on
  - the demo user throws `demo_read_only`; a globally banned user throws `banned`; a muted user throws `muted`
  - `starts_at` at 23 hours and at 7 days 1 hour throw `invalid_start`; 1 day and 7 days succeed
  - turn of 6 hours throws `invalid_turn`; team sizes 0 and 5 throw `invalid_team_size`
  - a 151-character statement throws `statement_too_long`; 151 background words throw `too_many_words`; an empty statement throws `statement_required`
  - the owner becomes captain of their side
  - a fourth unfinished debate throws `too_many_debates`; cancelling one makes room
  - a non-owner cancelling throws `forbidden`; cancelling a running debate throws `debate_started`
  - a hidden debate is absent from `debate_list` and `similar_debates` for an outsider
  - `similar_debates('Should babies be baptised?')` finds `Infants should be baptised` and returns at most 5
  - no base table is selectable by `authenticated`
- [ ] **Step 2:** Run `npx supabase db reset && npm run test:db`. Expected: only `16_debates_core` fails.
- [ ] **Step 3:** Implement. Install with `create extension if not exists pg_trgm with schema extensions`. Order by `similarity` descending with a threshold of 0.2, adjusting it only if the test above fails. `seed.sql` holds one update that turns the switch on.
- [ ] **Step 4:** Run the same command. Expected: all pass, including `10_no_anon_functions`.
- [ ] **Step 5:** Commit `feat(debates): switch, tables and creating a debate`.

### Task 3: Teams

**Files:** Create `20261215000021_debates_teams.sql`, `supabase/tests/17_debates_teams.test.sql`; modify `src/lib/errors.ts`

**Interfaces (produces):**

- `invite_to_debate(debate_id uuid, username text, side text, as_captain boolean)`: a call-out in a public debate, an invite in a private one
- `request_to_join(debate_id uuid, side text, reason text)`: public only, reason 1 to 300 characters
- `answer_request(request_id uuid, accept boolean, drop_call_out boolean default false)`
- `withdraw_request(request_id uuid)`; `leave_debate(debate_id uuid)`
- `drop_member(did uuid, uid uuid)` (internal): marks them left, hands on the captaincy, and cancels or closes when the rules say so. Leaving, account deletion and part 2 all use it.
- `close_debate(did uuid, outcome text)` (internal): sets `closed`, `closed_at` and the outcome, and withdraws pending requests
- `pick_captain(did uuid, side text, at_random boolean)` (internal)
- `notify(uid uuid, kind text, did uuid, data jsonb default '{}')` (internal): an empty function here, filled in by Task 6
- View `debate_open_requests`: call-outs in debates you can read; join requests you can answer; your own

**Rules:** The owner may invite to either side, and a captain to their own. Only the owner may set `as_captain`, only for the other side, one at a time. Join requests are answered by that side's captain, or by the owner while it has none. Pending invites can't exceed a side's open seats. Before the start, leaving deletes the row; after it, sets `left_at`.

- [ ] **Step 1: Write the failing tests:**
  - calling out someone who blocked you throws `cannot_invite`, the same code as an unknown username
  - someone who declined a call-out can't be called out again in that debate (`cannot_invite`)
  - a called-out captain who accepts has role `captain`; one who declines leaves the spot open
  - a join request is accepted as `member`, even when there's no captain
  - the owner declining a request for the other side raises `declined_count`; a captain declining for their own side doesn't
  - accepting the last seat with a captain call-out pending throws `would_drop_call_out`; with `drop_call_out => true` it succeeds and the call-out is `withdrawn`
  - a full side throws `side_full`; joining a side captained by someone who blocked you throws `cannot_join`
  - accepting someone who is already in three debates throws `too_many_debates`
  - `request_to_join` on a private debate throws `invite_only`; an invite to a private debate needs no approval
  - joining or accepting once running throws `debate_started`
  - the owner leaving before the start cancels the debate
  - a captain leaving a running debate hands over to the earliest `joined_at`; the person who left can't rejoin and no longer counts towards their three
  - both sides empty closes it with `no_winner`
  - deleting the account of a captain mid-debate hands over the captaincy too
- [ ] **Step 2:** Run the database tests. Expected: only `17` fails.
- [ ] **Step 3:** Implement. Every function locks the debate row first (`for update`). Extend `keep_former_author()` to call `drop_member` for each unfinished debate.
- [ ] **Step 4:** Run again. Expected: all pass.
- [ ] **Step 5:** Commit `feat(debates): joining, call-outs, captains and leaving`.

### Task 4: The clock

**Files:** Create `20261215000022_debates_rounds.sql`, `supabase/tests/18_debates_clock.test.sql`

**Interfaces (produces):**

- `advance_debate(did uuid)` (internal): does nothing unless `starts_at` or `deadline` has passed
- `debates_tick()`: advances every overdue debate, skipping locked rows; one debate's failure is logged and doesn't stop the others
- Cron job `debates-tick`, every minute; cron job `debates-cleanup`, daily, which deletes `cron.job_run_details` older than 7 days

**Rules:** `turn_no` 1 to 6; odd is affirmative, even is negative; the round is `ceil(turn_no / 2)`. Closing is phase `closing` with `turn_no` 7 for both sides. Every deadline is `now() + turn_hours`, counted from when the step really happens, so a late timer never shortens a turn. Writes check `now() < deadline` themselves and raise `turn_over`. An exception undoes that call's own advance, so closing is left to the timer.

- [ ] **Step 1: Write the failing tests**, moving stored times back rather than waiting:
  - start time passed with both sides filled: `running`, turn 1, deadline = now + 12 hours
  - an empty side: `closed`, `no_opponent`; pending requests become `withdrawn`
  - no accepted captain: one of that side's members becomes captain
  - start time two days ago: still a full turn
  - turn 1 overdue: `negative_won`; turn 2 overdue: `affirmative_won`
  - closing overdue: `completed`
  - a tick on a debate that isn't due changes nothing
  - `cron.job` has both jobs
- [ ] **Step 2:** Run. Expected: only `18` fails.
- [ ] **Step 3:** Implement, with `create extension if not exists pg_cron with schema pg_catalog`.
- [ ] **Step 4:** Run. Expected: all pass.
- [ ] **Step 5:** Commit `feat(debates): turns, deadlines and the timer`.

### Task 5: Drafts, points and closing statements

**Files:** Extend `20261215000022_debates_rounds.sql`; create `supabase/tests/19_debates_points.test.sql`; modify `src/lib/errors.ts`

**Interfaces (produces):**

- Tables `debate_drafts(debate_id, side, turn_no, body, version, ready_by, locked_by, locked_until, updated_by, updated_at)`, `debate_draft_versions(id, debate_id, side, turn_no, body, saved_by, saved_at)`, `debate_points(id, debate_id, side, turn_no, body, author_id null, approved_by null, sent_at, removed_at)`, unique on `(debate_id, side, turn_no) where removed_at is null`
- `save_draft(debate_id uuid, body text, base_version int) returns int`: takes or renews a five-minute lock, clears `ready_by`, returns the new version
- `release_draft(debate_id uuid)`; `mark_draft_ready(debate_id uuid, version int)`; `send_point(debate_id uuid, version int)`
- Views `my_draft` and `my_draft_versions` (your side only, current members only), `debate_points_view` (author and approver names, `Former user` when gone)

**Rules:** The point's author is the last person to edit. `send_point` is allowed for a teammate other than `ready_by` and the last editor once it's Ready; for the captain alone when `deadline - now() <= interval '3 hours'`; or for the only current member of a side. An old copy is kept when the editor changes, when the last copy is over five minutes old, or when the new text is under half as long. Sending deletes that turn's draft and copies.

- [ ] **Step 1: Write the failing tests:**
  - the other side, an outsider and someone who left see no rows in `my_draft`
  - saving out of turn throws `not_your_turn`; after the deadline, `turn_over`
  - a teammate saving while the lock is held throws `draft_locked`; after five minutes it works
  - a wrong `base_version` throws `draft_changed`, and so does sending or approving an old version
  - 501 words throws `too_many_words` on send, 500 sends; an empty draft throws `draft_empty`
  - the writer approving their own draft throws `needs_approval`; a teammate's approval sends it; editing after Ready needs approval again
  - the captain alone at 3 hours 1 minute throws `needs_approval`, at 3 hours it sends; a non-captain at 3 hours throws `needs_approval`
  - a one-person side sends with no approval
  - sending turn 1 makes it turn 2 with a fresh deadline; sending turn 6 starts `closing`
  - a second send for the same turn is refused
  - after the first closing statement, `debate_points_view` shows it to its own team only; after the second, the phase is `closed`, the outcome `completed`, and everyone sees both
  - one closing statement plus timeout: it shows, and the other side simply has no row
  - a wiped draft's old text is in `my_draft_versions`
- [ ] **Step 2:** Run. Expected: only `19` fails.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: all pass.
- [ ] **Step 5:** Commit `feat(debates): shared drafts, points and closing statements`.

### Task 6: Readers' comments and the Inbox data

**Files:** Create `20261215000023_debates_comments_inbox.sql`, `supabase/tests/20_debates_inbox.test.sql`; modify `src/lib/errors.ts`, `src/lib/database.types.ts` (regenerate)

**Interfaces (produces):**

- `debate_comments(id, debate_id, point_id, author_id null, former_author_id, body, created_at, deleted_at)`, unique on `(point_id, author_id)`. `point_id` is the affirmative point that opened the round, so part 2's rollback can take the round's comments with it.
- `add_debate_comment(debate_id uuid, body text)`, `delete_debate_comment(id uuid)`, view `debate_comments_view` (with `round`)
- `inbox_items(id, user_id, kind, debate_id, data, created_at, read_at)`
- View `my_tasks(kind, debate_id, statement, request_id, due_at)`, worked out from current state. `kind`: `your_turn | approve_draft | invited | join_request`
- View `my_updates(id, kind, debate_id, statement, data, message, created_at, read_at)`: `inbox_items` plus `notices` of kind `info`. `kind`: `debate_started | new_point | result | request_accepted | request_declined | call_out_declined | call_out_withdrawn | debate_cancelled | became_captain | member_left | notice`
- `mark_updates_read()`, which also acknowledges info notices; `debates-cleanup` also deletes items read over 30 days ago

**Rules:** You're never told about your own action. `approve_draft` replaces `your_turn` for teammates of whoever marked it Ready. The closing phase counts as `your_turn` for a side until it has sent. Comments from people you blocked are hidden. `keep_former_author()` also stamps debate comments.

- [ ] **Step 1: Write the failing tests:**
  - commenting before the first point throws `comments_closed`; a second comment in a round throws `one_comment`, also after deleting the first; round 2 allows another
  - 151 words throws `too_many_words`; a team member, or someone who left, throws `forbidden`; a closed debate throws `comments_closed`
  - an outsider commenting on a hidden debate throws `forbidden`
  - a blocked person's comment isn't in the blocker's view
  - `your_turn` shows for the side to move and disappears once anyone on it sends; `approve_draft` shows for the teammate and not the writer
  - `join_request` disappears for the owner once the side has its own captain
  - `new_point` goes to both teams except the sender; `result` goes to everyone on both
  - another person's items are never visible; with the switch off both views are empty
  - `mark_updates_read()` marks only your own
- [ ] **Step 2:** Run. Expected: only `20` fails.
- [ ] **Step 3:** Implement, filling in `notify()` and its calls in the earlier functions.
- [ ] **Step 4:** Run. Expected: all pass. Then `npm run db:types`, prettier, and `npm run typecheck`.
- [ ] **Step 5:** Commit `feat(debates): comments and the inbox`.

### Task 7: Wording, word counts and quotes

**Files:** Create `src/lib/words.ts`, `src/lib/debates.ts`, `tests/unit/words.test.ts`, `tests/unit/debates.test.ts`, `tests/unit/prepare-quotes.test.ts`; modify `src/lib/youversion.ts:46`

**Interfaces (produces):**

- `countWords(text: string): number`
- `type Side = "affirmative" | "negative"`, `sideToMove(turnNo: number): Side`, `roundOf(turnNo: number): number`
- `timeLeft(deadline: string, now: Date): string`; `outcomeText(outcome: string): string`
- `prepareQuotedBody(body, options?: { maxChars?: number; whenUnchecked?: "refuse" | "allow" })`, defaulting to today's 1,000 and `refuse`

- [ ] **Step 1: Write the failing tests:**

```ts
expect(countWords("  one\n two three ")).toBe(3);
expect(countWords("   ")).toBe(0);
expect([1, 2, 3, 4, 5, 6].map(roundOf)).toEqual([1, 1, 2, 2, 3, 3]);
expect(sideToMove(4)).toBe("negative");
expect(timeLeft("2026-12-15T19:20:00Z", new Date("2026-12-15T12:00:00Z"))).toBe("7h 20m left");
expect(timeLeft("2026-12-15T12:00:30Z", new Date("2026-12-15T12:00:00Z"))).toBe("Less than a minute left");
expect(timeLeft("2026-12-15T11:59:00Z", new Date("2026-12-15T12:00:00Z"))).toBe("Time's up");
expect(outcomeText("affirmative_won")).toBe(
  "The negative team did not respond. The debate goes to the affirmative team.",
);
expect(outcomeText("negative_won")).toBe(
  "The affirmative team did not respond. The debate goes to the negative team.",
);
expect(outcomeText("no_opponent")).toBe("Nobody took the other side.");
expect(outcomeText("completed")).toBe("Both sides finished. No winner is chosen.");
```

With `fetch` failing, `prepareQuotedBody("@john3:16", { whenUnchecked: "allow" })` returns `{ body: "@JHN.3.16" }`, the default returns an error, and a 404 is refused in both. Pin SQL to the same count by adding `select is(public.word_count(E'  one\n two three '), 3)` to `16_debates_core`.

- [ ] **Step 2:** Run `npm test`. Expected: the new tests fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test && npm run test:db`. Expected: all pass.
- [ ] **Step 5:** Commit `feat(debates): wording, word counts and quote checks`.

### Task 8: Reads and Server Actions

**Files:** Create `src/lib/debate-queries.ts`, `src/app/(app)/debates/actions.ts`; modify `src/lib/validation.ts`, `tests/unit/validation.test.ts`, `src/lib/errors.ts`

**Interfaces (produces):**

- `debatesEnabled(): Promise<boolean>`, cached per request, from `i_can_use_debates()`
- `listDebates(tab: "open" | "running" | "closed" | "mine")`, `getDebate(id: string)`, `getInbox(): Promise<{ tasks: Task[]; updates: Update[]; unread: number }>`, where `unread` is all tasks plus unread updates
- `debateSchema` in `validation.ts`
- Actions returning `ActionResult`: `createDebateAction`, `cancelDebateAction`, `inviteAction`, `requestToJoinAction`, `answerRequestAction`, `withdrawRequestAction`, `leaveDebateAction`, `saveDraftAction`, `markReadyAction`, `sendPointAction`, `addDebateCommentAction`, `deleteDebateCommentAction`, `markUpdatesReadAction`; plus `similarDebatesAction(statement)`, which returns the matches

**Rules:** `createDebateAction` creates the debate, then sends its call-outs. If a call-out fails, the debate stays and the message names who couldn't be called out. `markReadyAction` and a solo or captain send check quotes first with `whenUnchecked: "allow"` and `maxChars: 5000`, and save the tidied text before going on.

- [ ] **Step 1:** Write failing unit tests for `debateSchema` (each limit in Global Constraints, at and just past it), and a test that every code raised in the four migrations has a message in `errors.ts`. Follow `tests/unit/errors.test.ts` if it already does this.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test && npm run typecheck && npm run lint`. Expected: pass.
- [ ] **Step 5:** Commit `feat(debates): queries and actions`.

### Task 9: Tab, list and create form (needs Task 1 approved)

**Files:** Create `debates/page.tsx`, `debates/new/page.tsx`, `src/components/debates/DebateCard.tsx`, `DebateForm.tsx`, `tests/e2e/debates.spec.ts`, `tests/e2e/debates-off.spec.ts`; modify `playwright.config.ts`, `src/components/AppNav.tsx`, `src/app/(app)/layout.tsx`, `src/app/(app)/profile/page.tsx`, `tests/e2e/sidebar.spec.ts`

**Interfaces:** Produces `SideNav`, `TopNav` and `BottomNav` with props `{ debates: boolean; unread: number }`. Their loading state shows today's five tabs.

**Rules:** With debates on, phones and tablets show Today, Bible, Groups, Debates (short `Debates`, tab code `DBT`), Profile. Profile is highlighted on `/settings`. Desktop shows all six. With debates off, navigation is exactly as today and `/debates` is a 404. The Settings button on Profile is always there.

- [ ] **Step 1:** Write failing browser tests: create a debate that calls someone out, and see it under Open to join with "called out" beside their name; similar debates appear while typing and don't block creating; a refused form keeps what was typed; Settings is reachable from Profile at 375 px; no sideways scrolling at 320 px. `debates-off.spec.ts`: with the switch off there's no tab, navigation is as today and `/debates` is not found. It turns the switch off and back on with the local secret key, as `smoke.spec.ts:102` does. Other tests need the switch on, so give it its own Playwright project that depends on the main one and runs last.
- [ ] **Step 2:** Run `npx playwright test debates sidebar`. Expected: the new tests fail.
- [ ] **Step 3:** Implement from the approved mockups. Start times are entered and shown in the viewer's profile timezone.
- [ ] **Step 4:** Run again. Expected: pass.
- [ ] **Step 5:** Commit `feat(debates): tab, list and create form`.

### Task 10: The debate page (needs Task 1 approved)

**Files:** Create `debates/[id]/page.tsx`, `src/components/debates/Teams.tsx`, `Rounds.tsx`, `DraftBox.tsx`, `Countdown.tsx`, `DebateComments.tsx`, `AutoRefresh.tsx`; extend `tests/e2e/debates.spec.ts`

**Rules:** `AutoRefresh` calls `router.refresh()` every 30 seconds while the page is visible and the debate isn't closed. `DraftBox` saves two seconds after typing stops, shows the word count, and never replaces text being typed. On `draft_locked` or `draft_changed` it keeps the typed text, says who is editing, and offers to load the team's version. The closing box says: "Say something kind about the other side, and what you learned from them." `would_drop_call_out` asks the owner to confirm. Former users use `Avatar` and `AuthorName`.

- [ ] **Step 1:** Write failing browser tests, moving deadlines with the secret key and calling `debates_tick`:
  - two people play a whole debate: six points, two closing statements, "Both sides finished. No winner is chosen."
  - the first closing statement isn't visible to the other side until theirs is sent
  - a missed turn shows "The negative team did not respond. The debate goes to the affirmative team."
  - a debate nobody joined shows "Nobody took the other side."
  - on a team of two, the second person sees the draft as locked, then approves and sends it
  - a reader comments once, and the box is replaced until the next round
  - `@john3:16` in a point opens the passage card
- [ ] **Step 2:** Run `npx playwright test debates`. Expected: FAIL.
- [ ] **Step 3:** Implement from the approved mockups.
- [ ] **Step 4:** Run again. Expected: pass.
- [ ] **Step 5:** Commit `feat(debates): the debate page`.

### Task 11: The Inbox on Today (needs Task 1 approved)

**Files:** Create `src/components/Inbox.tsx`, `tests/e2e/inbox.spec.ts`; modify `src/app/(app)/today/page.tsx`, `src/app/(app)/layout.tsx:67-77`

**Rules:** The Inbox goes between the Log Read section and "Your week". "Needs you" comes first, soonest deadline on top; Updates follow. With nothing in it, it's one quiet line. Opening Updates marks them read. With debates on, the banner shows only warnings, because info notices are in Updates. With debates off, the banner works as today and there's no Inbox.

`InboxIcon` sits at the top right of Today, level with the date, as drawn in the mockup: 48px, a quiet outline when `unread` is 0; lit yellow with the count when it isn't. The letter drop and three glows are CSS only and play once per page load; the global reduced-motion rule turns them off. It's a link to `#inbox`, named "Inbox, 2 new" or "Inbox, nothing new", and moves focus to the Inbox. With debates off it isn't there.

- [ ] **Step 1:** Write failing browser tests: an invited person sees it under Needs you with a count on the Today tab; accepting removes it; "Your turn" appears and goes once sent; an info notice shows in Updates and not as a banner; a warning still shows as the banner. The icon is named "Inbox, 1 new" and lit while something waits, then "Inbox, nothing new" and not lit; clicking it focuses the Inbox.
- [ ] **Step 2:** Run `npx playwright test inbox`. Expected: FAIL.
- [ ] **Step 3:** Implement. Counts are announced to screen readers, as in "Today, 2 waiting".
- [ ] **Step 4:** Run again. Expected: pass.
- [ ] **Step 5:** Commit `feat: the Inbox on Today`.

### Task 12: Check the whole thing

- [ ] **Step 1:** Run `npm run format:check && npm run lint && npm run typecheck && npm test && npm run build && npm run test:db && npm run e2e`. Expected: all pass.
- [ ] **Step 2:** With the local app, look at the list, form, running debate, closed debate, Inbox, Profile and Settings at every size in Global Constraints, in light and dark, at 100% and 150% text. Use two 500-word points. Fix what's off and add a browser test for anything that broke.
- [ ] **Step 3:** Write `docs/launch/debates-switch.md`: how Jacob adds test accounts to `debate_testers`, how he turns the switch on, and that it waits for parts 2 and 3.
- [ ] **Step 4:** Commit `docs: how to test and switch on debates`.
