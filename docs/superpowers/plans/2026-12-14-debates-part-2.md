# Debates Part 2 (Troll Protection) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A team can vote out a troll, anyone can report one, and site admins can undo the damage and keep that person out of debates.

**Architecture:** As in part 1, every rule lives in Postgres: private tables, read-only views, checked functions. Debate reports get their own tables instead of new columns on `reports`, so the moderation that's already live isn't touched. Points a moderator removes stay in `debate_points`, marked with the action that removed them, and the log reads them from there.

**Tech Stack:** Supabase Postgres 17, pgTAP, Next.js 16.4 App Router, Tailwind v4, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-14-debates-design.md`, mainly "Trolls", "When people leave" and "Testing".

**Not in this plan:** part 3 (reminder emails).

## Global Constraints

- Branch `feat/debates-trolls`, cut from `feat/debates`. Its PR opens after part 1's is merged, and only when Jacob says "ship it". Never merge.
- Part 1's migrations (`20261215000020` to `23`) may be live by then: never edit them here. New files start at `20261216000024`.
- Run everything against local Supabase. `.env.local` is the live project: override the URL and key, and never edit it. Back up Jacob's local debates before each `supabase db reset` and restore them after.
- The Supabase secret key never goes in git, chat or Vercel.
- ADR 0002: RLS on every table, no client access to base tables, `security definer` functions with a fixed `search_path`, execute granted only to `authenticated`, internal functions granted to nobody, select-only views (revoke all first).
- Load the `supabase:supabase-postgres-best-practices` skill before writing SQL, and read the matching guide in `node_modules/next/dist/docs/` before writing Next.js code.
- Error codes are short strings, each with a plain message in `src/lib/errors.ts`.
- Probation is exactly 30 days. Removal and report reasons: 1 to 300 characters for a vote, up to 500 for a report's note.
- Light and dark; 320, 375, 768, 1024, 1280 and 1920 px; 100% and 150% text.
- At most three new signed-up accounts in the browser tests (local sign-ups are limited to 30 per five minutes). Use `addPerson` for anyone who never signs in.

## Calls made here (the spec doesn't say; Jacob can overrule)

- The captain starting a vote counts as a yes. The person being voted on isn't told until it passes, so they can't wreck the draft first. They're then told the reason.
- A vote that fails can't be started again on the same person until the next turn.
- A vote ends without a result if its target leaves or becomes captain, or if the captain who started it leaves.
- Anyone who is or was in a debate, and any site admin, can report a **person** in it, with a note saying what they did. This is how captains, and teammates who leave before the vote finishes, get reported.
- Site admins can moderate debates they're in (Jacob). Only a report about the admin personally goes to another admin: they're told one is waiting, not who sent it.
- Site admins get an Inbox item when a report is waiting, because a turn can be over in 12 hours.
- Restart and rollback also work during closing statements, and both need someone left on each side.
- Tools don't close a report, because one report may need two of them (go back to a point, then probation). The admin marks it done, which covers every open report about the same thing. For a team's removal, the decision itself closes it.
- A point that's taken down leaves a line saying so. A whole debate that's taken down disappears for everyone and ends if it was running. Neither can be undone.
- Probation and bans reach the person as the red banner they must acknowledge.
- The "we've changed our terms" notice goes out when debates are switched on, not before.

## Review Focus

- The person being voted on becomes captain while the vote is open, because the captain left: the vote ends, and nobody removes a captain by vote. (Task 2)
- Two admins act on the same report at once: the second is told it's been handled. No second penalty, and no second rollback of a turn that has just restarted. (Tasks 3 and 4)
- The author deletes the comment, or their account, before an admin looks: the report still shows what was said and every button still behaves. (Task 3)
- A site admin is the person reported: they learn a report is waiting but not who sent it or why. In a debate they're only a member of, every tool works. (Tasks 3 and 6)
- A point is taken down while the debate is running: its place says so, instead of "Next" or "is writing". (Tasks 4 and 7)

## Files

| File                                                          | Holds                                                          |
| ------------------------------------------------------------- | -------------------------------------------------------------- |
| `supabase/migrations/20261216000024_debates_penalties.sql`    | probation, bans, taking someone off their teams                |
| `supabase/migrations/20261216000025_debates_votes.sql`        | removal votes                                                  |
| `supabase/migrations/20261216000026_debates_reports.sql`      | reports, hidden access, the admin queue                        |
| `supabase/migrations/20261216000027_debates_admin_tools.sql`  | restart, rollback, close, take down, delete for good, the log  |
| `supabase/tests/21` to `24_debates_*.test.sql`                | one test file per migration                                    |
| `src/components/MoreMenu.tsx`                                 | the "…" menu, taken out of `ContentMenu.tsx`                   |
| `src/components/debates/DebateMenu.tsx`                       | report, remove and admin tools on the debate page              |
| `src/components/debates/RemovalVote.tsx`                      | the vote, on the debate page and in the Inbox                  |
| `src/app/(app)/moderation/debates.tsx`, `debate-actions.ts`   | the debate sections of the Moderation page and their actions   |
| `tests/e2e/debates-trolls.spec.ts`                            | browser tests                                                  |

Views are changed with `create or replace view`, adding columns at the end only.

---

### Task 1: Probation and bans

**Files:** Create `20261216000024_debates_penalties.sql`, `supabase/tests/21_debates_penalties.test.sql`; modify `src/lib/errors.ts`

**Interfaces (produces):**

- `debate_penalties(user_id pk, is_ban boolean, until timestamptz null, given_at)`; a ban has no `until`
- `debate_penalty(uid uuid) returns text` (internal): `'debate_ban'`, `'debate_probation'` or null
- `my_debate_penalty() returns table (kind text, until timestamptz)`, granted to clients
- `drop_member(did uuid, uid uuid, how text default 'left')` (internal; drop the two-argument version first). `how` is `left | removed`.
- `remove_from_debates(uid uuid)` (internal): `drop_member` for each unfinished debate in `debate_id` order, then withdraws their pending requests and invites
- `apply_debate_penalty(uid uuid, kind text)` (internal), `kind` is `probation | ban`
- `lift_debate_penalty(uid uuid)`: site admins only, and not on themselves
- `debate_members.was_removed boolean not null default false`; `debate_list` gains `i_was_removed`

**Rules:** `assert_can_debate()` and `assert_can_take_part()` raise the penalty's code, after the switch and site-wide checks. `invite_to_debate` treats a penalised person as `cannot_invite`. Reading, leaving, deleting their own comment and reporting still work. Probation given again restarts the 30 days; probation on a banned person throws `already_banned`.

With `how = 'removed'`, the member row always stays, even before the start, with `left_at` and `was_removed` set: that's what stops them rejoining and keeps a hidden debate readable to them. Their teammates get `member_removed` instead of `member_left`.

A trigger on `global_restrictions` calls `remove_from_debates` when `banned` becomes true, so a site-wide ban takes them off teams too.

Notice text, kind `warning`, with the date in their own timezone: "A moderator has put you on probation from debates until 13 January 2027. You can still read them, but you can't start, join or comment on one." / "A moderator has banned you from debates. You can still read them, but you can't start, join or comment on one." Lifting sends an `info` notice: "You can take part in debates again."

- [ ] **Step 1: Write the failing tests:**
  - on probation: `create_debate`, `request_to_join`, `add_debate_comment`, `save_draft` and accepting an invite each throw `debate_probation`; `debate_list` still returns the debate
  - `until` is 30 days away; once it's moved into the past, `create_debate` works
  - a ban throws `debate_ban` and has no end; `lift_debate_penalty` ends it; a non-admin lifting throws `forbidden`
  - inviting someone on probation throws `cannot_invite`
  - penalising a captain mid-debate hands the captaincy to the earliest `joined_at`
  - penalising the owner of an upcoming debate cancels it; pending requests become `withdrawn`
  - penalising someone in three debates takes them off all three
  - `ban_user(null, …)` takes the person off their teams; `mute_user(null, …)` doesn't, and they can still `save_draft`
  - probation on a banned person throws `already_banned`
- [ ] **Step 2:** Run `npx supabase db reset && npm run test:db`. Expected: only `21` fails.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run again. Expected: all pass, including `10_no_anon_functions` and `17_debates_teams`.
- [ ] **Step 5:** Commit `feat(debates): probation and bans`.

### Task 2: Voting a teammate out

**Files:** Create `20261216000025_debates_votes.sql`, `supabase/tests/22_debates_votes.test.sql`; modify `src/lib/errors.ts`

**Interfaces:**

- Consumes: `drop_member(did, uid, 'removed')`, `assert_can_take_part()`, `lock_debate`, `my_side_in`, `debate_captain`
- Produces:
  - `debate_votes(id, debate_id, side, target_id, started_by, reason, turn_no null, status 'open'|'passed'|'failed'|'ended', created_at, decided_at)`, unique on `(debate_id, side) where status = 'open'`; `debate_ballots(vote_id, user_id, agrees)`, primary key on both
  - `start_removal_vote(debate_id uuid, target uuid, reason text) returns text` (the status: a team of two passes at once)
  - `cast_ballot(vote_id uuid, agrees boolean) returns text`; `end_removal_vote(vote_id uuid)` (the captain takes it back)
  - `settle_vote(vote_id uuid) returns text` (internal)
  - View `debate_open_votes(id, debate_id, side, target_id, target_name, started_name, reason, yes_count, voters, my_ballot, i_started)`: current members of that side except the target
  - `my_tasks` gains kind `removal_vote`: `request_id` is the vote, `name` the target, `reason` the reason

**Rules:** Voters are the side's current members except the target. It passes when `yes * 2 > voters` and fails when `no * 2 >= voters`. Only ballots from current members count, and a ballot can't be changed. Works before the start and until the debate closes. Redefine `drop_member` so that, after the row changes, it ends or settles that side's open vote.

When it passes: `drop_member(…, 'removed')`, and the person gets a `removed` update with the reason in `data`. Task 3 adds the admin review to `settle_vote`.

- [ ] **Step 1: Write the failing tests:**
  - a member starting a vote throws `forbidden`, and so does voting on the captain or on the other side
  - team of 2: passes at once. Team of 3: passes only with the third person's yes, and fails on their no. Team of 4: the captain plus one yes passes; two noes fail it
  - the target sees nothing in `debate_open_votes` or `my_tasks`, and voting on themselves throws `forbidden`
  - voting twice throws `already_voted`; a second open vote on the same side throws `vote_open`
  - after it fails, starting it again in the same turn throws `vote_failed`; after the next turn begins it works
  - once removed: `my_draft` is empty for them, `save_draft` throws `forbidden`, they can read the debate, comment and rejoin are refused; their lock no longer blocks teammates
  - removed before the start: `request_to_join` and `invite_to_debate` for them are refused, and a hidden debate is still readable to them
  - the captain leaves and the target becomes captain: the vote is `ended` and the target is still in
  - someone leaves mid-vote, and it's counted again on the people left: in a team of 3, the other voter leaves and it passes; in a team of 4 with one yes and one no, the last voter leaves and it fails
  - the target leaves: the vote is `ended`
  - an empty reason throws `reason_required`, 301 characters `reason_too_long`
- [ ] **Step 2:** Run the database tests. Expected: only `22` fails.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run again. Expected: all pass.
- [ ] **Step 5:** Commit `feat(debates): a team can vote someone out`.

### Task 3: Reports and the admin queue

**Files:** Create `20261216000026_debates_reports.sql`, `supabase/tests/23_debates_reports.test.sql`; modify `src/lib/errors.ts`

**Interfaces:**

- Consumes: `apply_debate_penalty(uid, kind)`, `settle_vote`, `is_site_admin(uid)`
- Produces:
  - `debate_reports(id, debate_id null, kind 'statement'|'point'|'comment'|'person'|'removal', point_id null, comment_id null, reporter_id null, reporter_username, target_user_id null, target_username, snapshot, reason, note, status 'open'|'resolved'|'dismissed', created_at, resolved_by, resolved_at)`. Every link is `on delete set null`, so a report outlives what it's about.
  - `report_debate(debate_id uuid, kind text, target uuid, reason text, note text)`. `target` is null for the statement, otherwise the point, comment or person. `reason` is one of the four in `reports`.
  - `can_moderate_debate(did uuid, uid uuid)` (internal) and `i_can_moderate_debate(did uuid)` for views
  - `resolve_debate_report(report_id uuid, status text)`; `penalise_from_report(report_id uuid, kind text)`
  - Views `debate_report_queue` (open reports this admin can act on, with `statement`, `phase`, `turn_no`, `is_hidden`, `can_open`, `both_sides_filled`) and `debate_penalty_list`; function `debate_reports_for_others() returns int`
  - `debate_list` gains `i_can_moderate` and `only_by_report`; `my_tasks` gains kind `review_reports`, one row per debate, `due_at` the deadline or else the oldest report

**Rules:**

- `can_moderate_debate`: a site admin with debates on, a tester if it's a test debate, and, if it's hidden, an open report or a `debate_members` row of their own. It doesn't depend on being able to read the debate, because one that's been taken down may still need a penalty.
- `can_read_debate` also lets a site admin into a hidden debate while a report about it is open, and no longer. `similar_debates` still never lists it, and `only_by_report` keeps it off the Debates page.
- Reporting needs `can_read_debate`. A `person` report needs a `debate_members` row or `can_moderate_debate`, a target with a `debate_members` row, and a note. A closing statement can't be reported by the other side before the debate closes. Nobody can report themselves.
- One open report per reporter per thing: `already_reported`.
- `snapshot` is the whole text (statement and background, point, or comment), taken when it's reported.
- A passed vote adds a `removal` report (the captain's reason as the snapshot), unless the debate is hidden.
- `resolve_debate_report` covers every open report about the same thing. `penalise_from_report` also resolves a `removal`. Both lock the report row first and throw `report_handled` if it's no longer open. Neither locks the report's debate: `remove_from_debates` locks debates in order, and holding one first could deadlock.
- An admin who is the target has no row in the queue. `debate_reports_for_others` counts those, and acting on one throws `forbidden`.

- [ ] **Step 1: Write the failing tests:**
  - a reader reports a statement, point and comment; the queue has the full text of a 500-word point
  - the same reporter twice throws `already_reported`; someone else can still report it
  - a person who isn't in the debate reporting a `person` throws `forbidden`; someone who left can; no note throws `note_required`
  - an admin can't read a hidden debate or find it in `debate_list`; after a member's report they can; after `resolve_debate_report` they can't
  - a passed vote in a public debate and a visible private one adds a `removal` row; in a hidden one it doesn't
  - an admin on a team sees and can act on a report about someone else in that debate, hidden or not
  - an admin who is the one reported sees no queue row, `debate_reports_for_others()` returns 1, and acting on it throws `forbidden`
  - a non-admin sees nothing in either view, and every function here throws `forbidden` for them
  - `penalise_from_report` on a removal resolves it and leaves the removal in place; dismissing one gives no penalty
  - penalising the same removal twice throws `report_handled`
  - the comment is deleted by its author, then the author's account is deleted: the snapshot and username stay, and penalising throws `no_such_person`
  - with debates off, `report_debate` throws for a non-tester and the queue is empty
- [ ] **Step 2:** Run the database tests. Expected: only `23` fails.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run again. Expected: all pass.
- [ ] **Step 5:** Commit `feat(debates): reports reach the site admins`.

### Task 4: Restart, go back, close and take down

**Files:** Create `20261216000027_debates_admin_tools.sql`, `supabase/tests/24_debates_admin_tools.test.sql`; modify `src/lib/errors.ts`, `src/lib/database.types.ts` (regenerate)

**Interfaces:**

- Consumes: `can_moderate_debate`, `start_turn(did, turn)`, `close_debate(did, outcome)`
- Produces:
  - `debate_actions(id, debate_id null, action, actor_id null, actor_username, target_username null, created_at)`. `action`: `restart | rollback | close | take_down | delete | probation | ban | lift | no_penalty`
  - `debate_points` and `debate_comments` gain `removed_by_action uuid` and `removal 'undone'|'taken_down'`; `debate_comments` gains `removed_at`; `debates` gains `removed_at`; `debate_points.body` may be null
  - `restart_debate(debate_id uuid)`; `rollback_debate(point_id uuid)`; `stop_debate(debate_id uuid)`
  - `take_down_in_debate(kind text, id uuid)`, `kind` is `point | comment | debate`
  - `delete_reported(report_id uuid)`
  - `debate_list.outcome` may be `stopped`; `debate_points_view` gains `is_taken_down`
  - Views `debate_action_log` and `debate_removed_points(action_id, side, turn_no, body)`

**Rules:** Each locks the debate, then checks `can_moderate_debate`.

- **Restart and rollback:** phase `running` or `closing`, else `debate_over`; both sides need a current member, else `side_empty`. Rollback takes turns 1 to 6 and marks every point from that turn on `undone`, including ones already taken down. Then delete all the debate's drafts and their versions, and `start_turn`. A point already `undone` throws `already_removed`. Both teams get `debate_restarted` or `debate_rolled_back` (`data.side`, `data.turn`).
- **Stop:** `close_debate(did, 'stopped')`, on a running or closing debate.
- **Take down:** a point or comment, without changing the turn or the clock; a comment's author still can't comment there again. `debate` sets `removed_at`, closes it as `stopped` if it wasn't closed, withdraws requests, and tells members `debate_taken_down`. From then on `can_read_debate` is false for everyone, and `my_updates` gives no statement for it.
- **Delete for good:** `point` and `comment` reports blank the text and delete the comments under a point; a `statement` report deletes the whole debate, only once it's closed, else `debate_not_over`. `person` and `removal` throw `forbidden`. The report keeps its snapshot.
- `debate_points_view` returns a taken-down point with `is_taken_down` and an empty body, and never returns an undone one. Comments under either are hidden.
- The log shows a hidden debate's statement and removed text only while that admin can read it.
- Redefine Task 1 and 3's functions to write to the log.

- [ ] **Step 1: Write the failing tests:**
  - rollback to turn 3 from turn 5: turns 3 and 4 are gone from the view, turn 3 is live with a full deadline, drafts are gone, 1 and 2 are untouched, and the log has both texts
  - a comment on turn 3 is hidden, and its author can comment on the new turn 3; comments on turn 2 stay
  - rollback from closing to turn 6 removes a sent closing statement
  - the same rollback again throws `already_removed`
  - restart puts it on turn 1 with no points or comments; with an empty side it throws `side_empty`; on a closed debate `debate_over`
  - stop closes it with `stopped`, and nobody's win is recorded
  - taking down the point that's being answered changes neither `turn_no` nor `deadline`, and the view has `is_taken_down`; rolling back past it then hides it completely
  - taking down a closing statement in a closed debate works
  - a taken-down debate isn't readable by its members, an admin or through `similar_debates`; `my_updates` has no statement; it no longer counts towards anyone's three
  - an admin can still `penalise_from_report` after taking the debate down
  - `delete_reported` on a running debate's statement throws `debate_not_over`; on a closed one the debate is gone and the report's snapshot isn't
  - deleting a point for good empties its text everywhere except the report
  - every function throws `forbidden` for a non-admin, and works for an admin who is on a team in it
- [ ] **Step 2:** Run the database tests. Expected: only `24` fails.
- [ ] **Step 3:** Implement, then `npm run db:types`.
- [ ] **Step 4:** Run again. Expected: all pass.
- [ ] **Step 5:** Commit `feat(debates): admins can restart, go back and take down`.

### Task 5: Reporting and voting on the debate page

**Files:** Create `src/components/MoreMenu.tsx`, `src/components/debates/DebateMenu.tsx`, `RemovalVote.tsx`, `tests/e2e/debates-trolls.spec.ts`; modify `src/components/ContentMenu.tsx`, `debates/Rounds.tsx`, `Comments.tsx`, `Teams.tsx`, `src/components/Inbox.tsx`, `src/lib/debates.ts`, `src/lib/debate-queries.ts`, `src/lib/validation.ts`, `debates/actions.ts`, `debates/page.tsx`, `debates/new/page.tsx`, `debates/[id]/page.tsx`; test `tests/unit/debates.test.ts`

**Interfaces (produces):**

- `MoreMenu({ label: string, items: { label: string; onClick: () => void; danger?: boolean }[], disabled?: boolean })`, used by `ContentMenu` with no change to how it looks or works
- `ReportDialog` exported from `ContentMenu.tsx`, taking `title`, `action`, `hidden: Record<string, string>` and `noteRequired?: boolean`
- `DebateMenu({ debateId, kind, target, name, canReport, canRemove, adminItems })`
- `reportDebateAction`, `startVoteAction`, `castBallotAction`, `endVoteAction`, all `(state, form) => Promise<ActionResult>`

**Words:**

- Menus: "Report this point", "Report this comment", "Report this debate", "Report Sam", "Remove Sam from your team". The button is named for its target, as in "More about Sam's point".
- Vote: "Hannah wants to remove Sam from your team. Reason: …" with **Yes, remove Sam** and **No, keep Sam**. The captain sees "1 of 3 have said yes." and **Take it back**.
- Removing on a team of two says first: "Remove Sam now? There's nobody else on your team to ask. They can't come back."
- Inbox updates: "Your team voted to remove you from **X**. Reason: …"; "Sam was removed from your team in **X**"; "A moderator restarted **X** from round 1"; "A moderator took **X** back to the negative's second point"; "A moderator took down a debate you were in". `outcomeText('stopped')`: "The debate did not finish."
- Removed, on the page: "Your team removed you from this debate. You can still read it, but you can't take part."
- On probation or banned: the Debates page and debate pages say so and until when, with no start, join or comment buttons.

- [ ] **Step 1:** Write failing unit tests for each new `updateText` and `outcomeText` case, then failing browser tests:
  - a reader reports a point from its menu and sees "Thanks for reporting"; doing it again says they already have
  - in a team of three, the captain starts a vote, the target's page and Inbox show nothing, the third person votes yes from the Inbox, and the target then sees that they were removed and why
  - on a team of two, the captain removes the other at once, after confirming
  - the removed person's open draft box refuses to save and keeps what they typed on their screen
  - someone on probation sees the reason they can't start or join
  - the demo account has no menus
- [ ] **Step 2:** Run `npx vitest run debates && npx playwright test debates-trolls`. Expected: FAIL.
- [ ] **Step 3:** Implement in the existing Margin Notes style. Menus are the same quiet "…" as on posts, at the right of each half's heading, each comment and the status line.
- [ ] **Step 4:** Run those and `npx playwright test debates inbox former-user`. Expected: pass.
- [ ] **Step 5:** Commit `feat(debates): report people and vote a teammate out`.

### Task 6: The Moderation page

**Files:** Create `src/app/(app)/moderation/debates.tsx`, `debate-actions.ts`; modify `moderation/page.tsx`, `src/components/Inbox.tsx`, `src/lib/debate-queries.ts`; extend `tests/e2e/debates-trolls.spec.ts`

**Rules:** Site admins with debates on see four sections above today's reports, each hidden when empty:

- **Removed by their team:** who, which debate, the captain's reason, a link. Buttons: **30 days' probation**, **Ban from debates**, **No penalty**.
- **Debate reports:** the reason, who reported it, the text in full (folded like a long point), the note, and a link when `can_open`. Buttons: **Take down**, **30 days' probation**, **Ban from debates**, **Delete for good** (once closed, or for a point or comment), **Done**, **Nothing wrong**. Several reports about one thing show as one card: "Reported by 3 people".
- **On probation or banned:** who, until when, and **Lift**.
- If `debate_reports_for_others()` isn't 0: "1 report is about you. Another site admin has to look at it."

Every button that can't be undone asks first and says what will happen. Debate actions join "Recent actions", with removed points behind "Show what was removed". The Inbox item reads "There's a report to look at in **X**" with a button to `/moderation`.

- [ ] **Step 1:** Write failing browser tests:
  - an admin sees a team's removal, gives probation, and the card goes; that person gets the red banner with the date
  - "No penalty" closes the card and the person can start a debate
  - two reports on one comment are one card; **Take down** then **Done** clears it
  - an admin who is the one reported sees only the line about another admin
  - the admin's Inbox lights up for a report and goes out once it's done
  - a group moderator who isn't a site admin sees none of these sections
- [ ] **Step 2:** Run `npx playwright test debates-trolls`. Expected: the new ones FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run again. Expected: pass.
- [ ] **Step 5:** Commit `feat(debates): debate reports on the Moderation page`.

### Task 7: Admin tools on the debate page

**Files:** Modify `debates/[id]/page.tsx`, `src/components/debates/DebateMenu.tsx`, `Rounds.tsx`, `Comments.tsx`; extend `tests/e2e/debates-trolls.spec.ts`

**Rules:** Only when `i_can_moderate`. A point's menu adds **Take down this point** and, for turns 1 to 6 of an unfinished debate, **Go back to this point**. A comment's adds **Take down this comment**. The debate's adds **Restart from round 1**, **Close this debate** and **Take down this debate**. Restart and Go back are left out when a side is empty. Each confirms with what will happen, such as: "Go back to the negative's first point? It and the 2 points after it are taken down, and the negative gets a new 12 hours."

A taken-down point's half reads "This point was taken down by a moderator." A hidden debate opened through a report says: "You can read this because someone in it reported it. It closes to you once the report is done."

- [ ] **Step 1:** Write failing browser tests:
  - an admin goes back to turn 2 from turn 4; both teams' pages and Inboxes say so, and the right team has the draft box
  - an admin closes a debate and everyone sees "The debate did not finish."
  - a taken-down point says so while the other side is still writing
  - an admin opens a hidden debate from its report, and gets the 404 page after **Done**
  - the page doesn't scroll sideways at 320 px and 150% text with every menu and a vote showing
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npx playwright test debates debates-trolls`. Expected: pass.
- [ ] **Step 5:** Commit `feat(debates): admin tools on the debate page`.

### Task 8: Privacy, terms and switching on

**Files:** Modify `src/app/privacy/page.tsx`, `src/app/terms/page.tsx`, `docs/launch/debates-switch.md`, `tests/e2e/launch-pages.spec.ts`

**Rules:** Plain words, updated date on both. Part 3 adds the line about reminder emails.

- **Privacy:** what debates keep (points, comments, drafts until the turn ends, votes, reports); who sees what (public and visible ones: anyone signed in; hidden ones: the people in them, and site admins only while a report about one is open; drafts and removal votes: your team); sent points and comments stay as "Former user"; a copy of reported text is kept.
- **Terms:** a short "Debates" section: points can't be edited once sent, teams can remove someone by vote, admins can restart, go back, close or take down a debate, and trolling can mean 30 days' probation or a ban from debates. Arguing a side you don't hold is fine.
- **Switch doc:** the SQL for switching on also sends every account one `info` notice: "Debates are here. The terms and the privacy note now cover them." Also say that the tester list must include a site admin, how to make someone a site admin, and that a second admin is needed for reports about you.

- [ ] **Step 1:** Write a failing browser test that both pages mention debates, probation and the hidden-debate exception.
- [ ] **Step 2:** Run `npx playwright test launch-pages`. Expected: FAIL.
- [ ] **Step 3:** Write the text.
- [ ] **Step 4:** Run again. Expected: pass.
- [ ] **Step 5:** Commit `docs: privacy, terms and the switch cover debates`.

### Task 9: Check everything

- [ ] **Step 1:** Photograph the debate page (with a vote, with an admin's menus, with a taken-down point), the Moderation page and the Inbox at every width, theme and text size in Global Constraints, and fix what's wrong.
- [ ] **Step 2:** Run `npm run format:check && npm run typecheck && npm run lint && npx vitest run`, `npm run test:db`, `npx playwright test` and `npm run build`. Expected: all pass, no new lint warnings.
- [ ] **Step 3:** Restore Jacob's local debates, add a sample vote, reports and a site admin login for him to try, and write the login in the ignored `.superpowers/test-login.md`.
- [ ] **Step 4:** One fresh review of the whole branch against the spec and Review Focus. Fix what matters, each with a test first.
- [ ] **Step 5:** Commit, show Jacob the local version, and wait. Nothing is pushed until he says so.
