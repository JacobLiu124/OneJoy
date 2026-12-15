# Former User Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When someone deletes their account, their posts and comments stay up under the name "Former user".

**Architecture:** `author_id` on posts and comments becomes nullable and is cleared, not cascaded, when the profile goes. A trigger on `profiles` first stamps the rows with a random id that can't be traced to the person, and copies existing blocks onto that id, so people who blocked them still don't see their posts. The feed views supply the name.

**Tech Stack:** Postgres (Supabase), pgTAP, Next.js 16.4, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-14-debates-design.md`, section "When people leave".

## Global Constraints

- The name shown is exactly `Former user`. No username is shown beside it.
- Branch `feat/former-user`, cut from `main`. This ships as its own PR, before debates, and isn't behind the debates switch.
- Merging applies the migration to the live database. Push and open the PR only when Jacob says "ship it"; never merge.
- Run everything against local Supabase. `.env.local` points at the live project: override the URL and key, and never edit it.
- ADR 0002: clients read through views and write through checked functions.
- Read the matching guide in `node_modules/next/dist/docs/` before writing Next.js code.
- Must work in light and dark.

## Review Focus

- A former user's post is reported: the report is saved, with `Former user` as the target name. (Task 1)
- Someone blocked the person before they left: their posts stay hidden from the blocker. (Task 1)
- An account is deleted from the Supabase dashboard rather than in the app: posts still stay. (Task 1)
- The avatar's initials for "Former user" would read "FU": show a plain person icon instead. (Task 2)
- A moderator opens the menu on a former user's post: no Block or Warn/mute/ban, but Report and Remove work. (Task 2)

---

### Task 1: Posts and comments outlive the account

**Files:**

- Create: `supabase/migrations/20261214000018_former_user.sql`
- Create: `supabase/tests/15_former_user.test.sql`
- Modify: `src/lib/database.types.ts` (regenerate with `npm run db:types`, then `npx prettier --write`)

**Interfaces:**

- Produces: `feed_posts` and `feed_comments` with unchanged columns, where `author_id` and `author_username` are null and `author_display_name` is `Former user` for former users.
- Produces: trigger function `public.keep_former_author()`, `before delete on public.profiles for each row`. The debates plan extends it.
- Produces: `posts.former_author_id uuid`, `comments.former_author_id uuid`, and table `former_blocks (blocker_id uuid references profiles on delete cascade, former_author_id uuid, primary key (blocker_id, former_author_id))` with RLS on and no client access.

- [ ] **Step 1: Write the failing test** `15_former_user.test.sql`, in the style of `04_moderation.test.sql` (helpers `tests.create_user`, `tests.act_as`, `tests.uid`). Setup: `ann` posts in public group `g` and comments on `bob`'s post; `cat` has blocked `ann`; `adm` is a site admin. Then `ann` calls `delete_my_account()`. Keep the post id in a temp table, as `04` does.

```sql
-- as bob
select results_eq(
  $$ select author_display_name::text, author_username::text, author_id from public.feed_posts where id = (select post from ids) $$,
  $$ values ('Former user'::text, null::text, null::uuid) $$, 'the post stays, without the name');
select is((select body from public.feed_comments where id = (select comment from ids)), 'a comment', 'the comment stays');
select lives_ok($$ select public.report_content((select post from ids), null, 'other', null) $$, 'it can still be reported');
-- as cat
select is((select count(*)::int from public.feed_posts where id = (select post from ids)), 0, 'still hidden from someone who blocked them');
select is((select count(*)::int from public.feed_comments where id = (select comment from ids)), 0, 'the comment too');
-- as adm
select is((select target_username from public.reports where post_id = (select post from ids)), 'Former user', 'the report names a former user');
select lives_ok($$ select public.remove_post((select post from ids), 'x') $$, 'it can still be removed');
-- as the table owner
select is((select count(*)::int from public.posts where former_author_id = (select old_id from ids)), 0, 'the old account id is not kept');
select lives_ok($$ delete from auth.users where id = tests.uid('bob') $$, 'deleting from the dashboard works');
select is((select count(*)::int from public.posts where id = (select bobs_post from ids)), 1, 'and keeps the post');
select ok(not has_table_privilege('authenticated', 'public.former_blocks', 'select'), 'clients cannot read former_blocks');
```

Also assert that a group whose only member deletes their account is gone, with its posts.

- [ ] **Step 2: Run it and see it fail.** Run: `npx supabase db reset && npm run test:db`. Expected: `15_former_user` fails on "the post stays"; every other file passes.
- [ ] **Step 3: Write the migration.**
  - Drop `not null` from both `author_id` columns. Recreate `posts_author_id_fkey` and `comments_author_id_fkey` as `on delete set null`.
  - `keep_former_author()` (`security definer`, `set search_path = public`): make one `gen_random_uuid()`, set it as `former_author_id` on all of `old.id`'s posts and comments, copy `blocks` rows where `blocked_id = old.id` into `former_blocks`, and return `old`. Revoke execute from `public, anon, authenticated`.
  - Replace both feed views from their latest definitions (`feed_posts` in `20261207000015`, `feed_comments` in `20261123000007`): `left join` profiles, `coalesce(a.display_name, 'Former user')`, and one more `not exists` on `former_blocks` for `auth.uid()`. Then repeat the revoke and grant from `20261208000017_view_grants.sql`.
  - Replace `report_content` from `20261207000015`, with `coalesce(public.username_of(...), 'Former user')` for the target name. Repeat its revoke and grant.
- [ ] **Step 4: Run the tests.** Run: `npx supabase db reset && npm run test:db`. Expected: all files pass, including `10_no_anon_functions` and `14_view_grants`.
- [ ] **Step 5: Regenerate the types.** In `feed_posts` and `feed_comments`, `author_id` and `author_username` must be `string | null`. If the generator still says `string`, override those two fields in `src/lib/types.ts` (`FeedPost`, `FeedComment`) rather than hand-editing the generated file.
- [ ] **Step 6: Commit** `feat: posts and comments stay up after an account is deleted`.

### Task 2: Show "Former user" and tell people before they delete

**Files:**

- Create: `src/components/Author.tsx`, `tests/e2e/former-user.spec.ts`
- Modify: `src/components/Avatar.tsx`, `src/components/PostCard.tsx:32-37`, `src/components/CommentList.tsx:27-32`, `src/components/ContentMenu.tsx`
- Modify: `src/app/(app)/moderation/page.tsx:122`, `src/app/(app)/settings/page.tsx:119-122`, `src/app/privacy/page.tsx:107-112`, `src/app/terms/page.tsx:41-42` and `:89-90`

**Interfaces:**

- Consumes: the nullable `author_id` and `author_username` from Task 1.
- Produces: `Avatar({ seed: string | null, ... })`, which shows lucide's `UserRound` on `bg-surface-2 text-muted` when `seed` is null.
- Produces: `AuthorName({ name, username }: { name: string; username: string | null })` in `Author.tsx`: the bold name, then `@username` only if there is one. The debates plan reuses both.
- Changes: `MenuTarget.authorId: string | null`.

- [ ] **Step 1: Write the failing browser test.** Two users join a public group; one posts and deletes their account in Settings. The other sees the post with `Former user`, no `@`, and no `FU` in the article. Its menu has `Report` and neither `Block` item nor `Edit`.
- [ ] **Step 2: Run it.** Run: `npx playwright test former-user` with the local overrides. Expected: FAIL.
- [ ] **Step 3: Implement.** In `ContentMenu`, show Block and "Warn / mute / ban author" only when `authorId` is set. In the moderation page, print the target name without `@` when it is `Former user`.
- [ ] **Step 4: Update the words.**
  - Settings: "Permanently deletes your profile and check-ins. Your posts and comments stay up as "Former user", so delete any you don't want to leave behind first. Groups you own are handed to another member (or deleted with their posts if you're the only one). This can't be undone."
  - Privacy, "how long": "Until you delete your account. Deleting your account (in Settings) removes your profile and check-ins. Your posts and comments stay up, with your name changed to "Former user". Delete any you don't want to leave behind first, or email us and we'll remove them." Keep the sentences about reports and logs that follow.
  - Terms, permission: it "ends when you delete the post. If you delete your account, posts you leave up stay under the name "Former user"". Terms, ending: "That removes your profile and check-ins. Your posts and comments stay up as "Former user", as the privacy note explains."
  - Update the "last updated" date on both pages, if they show one.
- [ ] **Step 5: Run everything.** Run: `npm run format:check && npm run lint && npm run typecheck && npm test && npm run e2e`. Expected: all pass. Look at a former user's post in light and dark at 375 and 1280 px.
- [ ] **Step 6: Commit** `feat: show former users and explain it before deleting an account`.
