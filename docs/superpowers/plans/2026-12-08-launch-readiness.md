# Launch Readiness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close launch issues #64 and #66–#71 in three PRs (pages, auth, database). #65 is covered by the
dashboard steps written in Task 8.

**Architecture:** Each PR has its own branch.

| PR | Branch | Starts from | Tasks |
| --- | --- | --- | --- |
| Pages | `feat/launch-pages` | `origin/main` | 1–4 |
| Auth | `feat/auth-launch` | `feat/launch-pages` | 5–8 |
| Database | `fix/db-advisors` | `origin/main` | 9 |

`src/lib/site.ts` (Task 1) is the shared base: the site address and the contact email.

**Tech Stack:** Next.js 16 App Router (read `node_modules/next/dist/docs/` before using a file
convention), React 19, Tailwind v4, Supabase (`@supabase/ssr`), zod, Vitest (`tests/unit/**/*.test.ts`,
node env), Playwright (`tests/e2e`, local Supabase), pgTAP (`supabase/tests/database`, `npm run test:db`).

**Spec:** `docs/superpowers/specs/2026-12-08-launch-readiness-design.md`

## Global Constraints

- No paid service or dependency. HaveIBeenPwned's range API is free and needs no key.
- Never send a password or a full hash off the server. Only the first 5 hex characters of the uppercase
  SHA-1 go out, with the `Add-Padding: true` header.
- Email links use `siteUrl()`, never request headers.
- Sign-up age is **16+** worldwide. Checkbox copy: "I'm 16 or older and I agree to the terms and privacy
  note".
- Terms are governed by the law of **New South Wales, Australia**. The operator is an individual in NSW.
  The contact is `CONTACT_EMAIL`.
- Data is in Supabase `ap-northeast-1` (Tokyo). The processors are Supabase, Vercel, Google (Gmail
  SMTP) and YouVersion.
- The YouVersion card is kept as-is. The privacy page discloses its `x-yvp-installation-id` in
  localStorage and that YouVersion receives your IP address.
- No legal or security text overstates anything. The leaked check is "best effort on OneJoy's pages".
- Every UI works in light and dark mode.
- e2e runs with `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` and
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_local_e2e` (`.env.local` is LIVE; never edit it).
- Never touch the live database. The migration reaches it only on the owner's explicit OK.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Don't push until the owner
  says "ship it".

## Review Focus

1. A normal signed-in session (one not from a reset link) opens `/reset-password`. It must refuse to
   change the password and show the expired message (test in Task 7).
2. A reset link opened a second time, or after it expired, shows the friendly "expired" page, not a
   crash or a sign-in loop (test in Task 7).
3. HaveIBeenPwned is down, slow or returns 5xx. Sign-up and reset still succeed (unit test in Task 5).
4. `/robots.txt`, `/sitemap.xml` and `/opengraph-image` are fetched by a signed-out crawler. They must
   not redirect to `/sign-in` (test in Task 4).
5. Forgot-password is given an unknown email, a mixed-case or space-padded known email, or the demo
   email. The reply text is the same in every case (test in Task 6).

---

## PR A — Pages (`git switch -c feat/launch-pages origin/main`)

First commit the spec and this plan on the branch.

### Task 1: Shared site settings and public paths

**Files:**
- Create: `src/lib/site.ts`
- Modify: `src/lib/supabase/proxy.ts` (`PUBLIC_PATHS`)
- Test: `tests/unit/site.test.ts`

**Interfaces:**
- Produces:
  - `siteUrl(env?: Record<string, string | undefined>): string`. Returns an origin with no trailing
    slash. The default is `process.env`.
  - `CONTACT_EMAIL: string`.
  - `PUBLIC_PATHS` gains `/terms`, `/robots.txt`, `/sitemap.xml`, `/opengraph-image` and
    `/twitter-image`.

- [ ] **Step 1: Write failing tests** for `siteUrl`, and one test for `CONTACT_EMAIL`.
  - `siteUrl({ NEXT_PUBLIC_SITE_URL: "https://a.test/" })` gives `"https://a.test"`.
  - `siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" })` gives `"https://x.vercel.app"`.
  - With both set, `NEXT_PUBLIC_SITE_URL` wins.
  - `siteUrl({})` gives `"http://localhost:3000"`.
  - `CONTACT_EMAIL` matches `/^[^@\s]+@gmail\.com$/`.
- [ ] **Step 2:** Run `npx vitest run tests/unit/site.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement `site.ts`.**
  - Set `CONTACT_EMAIL` to the Gmail address the owner gives.
  - If it isn't given yet, leave it as `""` so its test stays red. That blocks shipping PR A, which is
    intended. Ledger it.
- [ ] **Step 4:** Add the five paths to `PUBLIC_PATHS` in `proxy.ts`.
- [ ] **Step 5:** Run the same command. Expected: PASS (or only the `CONTACT_EMAIL` test red, ledgered).
- [ ] **Step 6:** Commit with the message `feat(site): one source for the site address and contact email`.

### Task 2: Not-found and error pages (#67)

**Files:**
- Create:
  - `src/app/not-found.tsx` (server component);
  - `src/app/error.tsx` (`"use client"`);
  - `src/app/global-error.tsx` (`"use client"`, own `<html>`/`<body>`);
  - `src/app/e2e-throw/page.tsx`.
- Modify: `playwright.config.ts`. Add `process.env.E2E_THROW ??= "1"` next to `YOUVERSION_FAKE`.
- Test: `tests/e2e/launch-pages.spec.ts`

**Interfaces:**
- Consumes: `LinkButton` and `Button` from `@/components/ui`; `createClient` from
  `@/lib/supabase/server` (`getClaims` to decide the home link).

**Behaviour:**
- `e2e-throw` throws `new Error("e2e")` only when `process.env.E2E_THROW === "1"`. Otherwise it calls
  `notFound()`.
- not-found:
  - heading "This page isn't here", one muted line, a button;
  - the button reads "Go to Today" (`/today`) when signed in and "Go home" (`/`) when signed out.
- error:
  - heading "Something went wrong";
  - a "Try again" button calling `reset()` and a "Go home" link;
  - it never renders `error.message` or `digest`.

- [ ] **Step 1: Write failing e2e tests.**
  - `"an unknown page shows OneJoy's not-found page"`: signed in, `goto("/no-such-page")` gives
    status 404, the heading "This page isn't here" is visible, and the "Go to Today" link points to
    `/today`.
  - `"a crash shows the error page without details"`: `goto("/e2e-throw")` shows the heading
    "Something went wrong" and the "Try again" button, and the page text does not contain `e2e`.
  - Add `/e2e-throw` and `/no-such-page` handling. The proxy redirects signed-out users from unknown
    paths to sign-in, so add `/e2e-throw` to `PUBLIC_PATHS` only when `E2E_THROW === "1"`, and run the
    not-found test signed in (sign up via the helper copied from `smoke.spec.ts`).
- [ ] **Step 2:** Run `npx playwright test tests/e2e/launch-pages.spec.ts` with the e2e env.
  Expected: FAIL.
- [ ] **Step 3:** Implement the three pages and the throw route in the Margin Notes style, in light and
  dark mode.
- [ ] **Step 4:** Run it again. Expected: PASS. Check by eye in both themes with the `web-local`
  preview.
- [ ] **Step 5:** Commit with the message `feat(ui): OneJoy not-found and error pages`.

### Task 3: Terms, privacy and 16+ sign-up (#68)

**Files:**
- Create: `src/app/terms/page.tsx`
- Modify:
  - `src/app/privacy/page.tsx` (rewrite);
  - `src/lib/validation.ts` (the `ageConfirmed` message becomes `"You must be 16 or older and agree to
    the terms."`);
  - `src/app/(auth)/auth-forms.tsx` (the checkbox copy links `/terms` and `/privacy`);
  - `src/app/(auth)/layout.tsx` (a small footer with Privacy · Terms links);
  - `src/components/landing/LandingFooter.tsx` (add a Terms link next to Privacy).
- Test:
  - `tests/e2e/launch-pages.spec.ts`;
  - `tests/unit/validation.test.ts` (if a sign-up schema test exists, update it; otherwise add one).

**Interfaces:**
- Consumes: `CONTACT_EMAIL` (Task 1).

**Content:**
- Section lists for both pages are fixed by the spec's "Terms (`/terms`)" and "Privacy" bullets. Use
  every bullet, in plain language, with a "Last updated 8 December 2026" line.
- The YouVersion privacy policy link is `https://www.youversion.com/privacy-policy`.
- Biblica's line is copied from `src/components/landing/scenes.tsx:180`.

- [ ] **Step 1: Write failing tests.**
  - `"terms name NSW law, 16+ and the contact"`: `/terms` contains "New South Wales", "16" and
    `CONTACT_EMAIL`.
  - `"privacy lists who handles data"`: `/privacy` contains "Tokyo", "Supabase", "Vercel", "Gmail",
    "YouVersion", "installation ID" and `CONTACT_EMAIL`.
  - `"sign-up asks for 16+ and agreement"`: the `/sign-up` checkbox label contains "16 or older" and
    links to both `/terms` and `/privacy`.
  - Unit: `signUpSchema` without `ageConfirmed` gives the message
    `"You must be 16 or older and agree to the terms."`.
- [ ] **Step 2:** Run both suites. Expected: FAIL.
- [ ] **Step 3:** Implement the pages and copy changes.
- [ ] **Step 4:** Run `npx vitest run`, then the e2e file. Expected: PASS. Also run
  `npx playwright test tests/e2e/smoke.spec.ts -g "sign"` locally if Docker is up. The sign-up helper
  ticks the checkbox by role, so check it still finds it.
- [ ] **Step 5:** Commit with the message `feat(legal): terms page, fuller privacy note, sign-up is 16+`.

### Task 4: Sharing and search (#71)

**Files:**
- Create:
  - `src/app/opengraph-image.tsx` (`next/og` `ImageResponse`, 1200×630, static);
  - `src/app/twitter-image.tsx` (re-exports the default, `size`, `contentType` and `alt`);
  - `src/app/robots.ts`;
  - `src/app/sitemap.ts`.
- Modify: `src/app/layout.tsx` (`metadataBase: new URL(siteUrl())`).
- Test: `tests/e2e/launch-pages.spec.ts`

**Interfaces:**
- Consumes: `siteUrl()` (Task 1).
- `robots()` returns `{ rules: { userAgent: "*", allow: ["/", "/privacy", "/terms"], disallow: [...] },
  sitemap: siteUrl() + "/sitemap.xml" }`.
  - The `disallow` list holds `/auth/` and every top-level route under `src/app/(app)/`. List the
    directory to get them.
- `sitemap()` returns `/`, `/privacy` and `/terms` as absolute URLs.

- [ ] **Step 1: Write failing tests.** Each runs signed out, with a fresh context.
  - `"robots.txt is public and hides the app"`: status 200, no redirect, body contains
    `Disallow: /today` and `Sitemap:`.
  - `"sitemap lists the public pages"`: status 200, body contains `/terms`.
  - `"the share image is a PNG"`: `request.get("/opengraph-image")` gives status 200 with
    content-type `image/png`.
  - `"the landing page has an og:image"`: `meta[property="og:image"]` has absolute `content`.
- [ ] **Step 2:** Run the e2e file. Expected: FAIL.
- [ ] **Step 3:** Implement. The card uses the OneJoy wordmark and the highlighter-yellow mark, with the
  line "A Bible-reading companion".
- [ ] **Step 4:** Run the e2e file, then `npm run build`. Expected: PASS, and the build lists
  `opengraph-image` as static.
- [ ] **Step 5:** Commit with the message `feat(seo): share image, robots.txt and sitemap`.

---

## PR B — Auth (`git switch -c feat/auth-launch feat/launch-pages`)

### Task 5: Leaked-password check and fixed email links (#66)

**Files:**
- Create: `src/lib/pwned.ts`
- Modify:
  - `src/app/(auth)/actions.ts` (delete `siteOrigin()`; use `siteUrl()`; call the check in `signUp`);
  - `playwright.config.ts` (`process.env.PWNED_FAKE ??= "1"`).
- Test:
  - `tests/unit/pwned.test.ts`;
  - `tests/e2e/auth-launch.spec.ts`.

**Interfaces:**
- Produces:
  - `isPwned(password: string, fetchImpl?: typeof fetch): Promise<boolean | null>`;
  - `leakedPasswordError(password: string): Promise<string | undefined>`. It returns
    `LEAKED_PASSWORD_MESSAGE` when `isPwned` is `true`, and `undefined` for `false` or `null`.
  - `LEAKED_PASSWORD_MESSAGE = "This password has appeared in a data breach, so it isn't safe. Please
    choose a different one."`
- **Fake mode:**
  - When `process.env.PWNED_FAKE === "1"` and `process.env.NODE_ENV !== "production"`, `isPwned` makes
    no request.
  - In fake mode it returns `true` only for the exact password `"Pwned-Test-123"`.
- **Real mode:**
  - `GET https://api.pwnedpasswords.com/range/{prefix}` with headers `Add-Padding: true` and
    `User-Agent: OneJoy-password-check`, and `signal: AbortSignal.timeout(2000)`.
  - Parse the `SUFFIX:COUNT` lines; a count of 0 is padding.
  - Any thrown error or non-2xx returns `null`, logged as `console.warn("pwned check unavailable",
    status)`.

- [ ] **Step 1: Write failing unit tests** with a stub fetch.
  - `"password"`: the stub returns a body containing `1E4C9B93F3F0682250B6CF8331B7EE68FD8:9545824`,
    so the result is `true`, and the stub URL ends `/range/5BAA6`.
  - A body containing only the suffix with `:0` gives `false`.
  - A miss gives `false`.
  - The stub throws `AbortError`, so the result is `null`.
  - The stub returns 503, so the result is `null`.
  - The request headers include `Add-Padding: true`, and the URL never contains more than 5 hash
    characters.
- [ ] **Step 2:** Run `npx vitest run tests/unit/pwned.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `pwned.ts` with node `crypto` `createHash("sha1")`. Wire `signUp`: after
  schema validation, `const leaked = await leakedPasswordError(password); if (leaked) return { error:
  leaked };`. `emailRedirectTo` becomes `new URL("/auth/confirm?next=" + encodeURIComponent(next),
  siteUrl())`.
- [ ] **Step 4: Write a failing e2e test.** `"sign-up refuses a leaked password"`: fill the sign-up form
  with `Pwned-Test-123`, and the text `"appeared in a data breach"` is visible.
- [ ] **Step 5:** Run the unit tests and the e2e file. Expected: PASS.
- [ ] **Step 6:** Commit with the message `feat(auth): refuse leaked passwords; email links use the site
  address`.

### Task 6: Forgot password (#64, part 1)

**Files:**
- Create:
  - `src/app/(auth)/forgot-password/page.tsx`;
  - `supabase/templates/recovery.html`;
  - `supabase/templates/confirmation.html`.
- Modify:
  - `src/app/(auth)/actions.ts` (add `requestPasswordReset`);
  - `src/app/(auth)/auth-forms.tsx` (add `ForgotPasswordForm` and a "Forgot password?" link in
    `SignInForm`);
  - `src/lib/validation.ts` (`forgotPasswordSchema = z.object({ email: <same as signIn> })`);
  - `src/lib/supabase/proxy.ts` (`PUBLIC_PATHS` and `AUTH_PAGES` add `/forgot-password`);
  - `supabase/config.toml` (see below).
- Test: `tests/e2e/auth-launch.spec.ts`

**Interfaces:**
- Produces:
  - `requestPasswordReset(_: AuthState, form: FormData): Promise<AuthState>`. It always returns
    `{ checkEmail: email }` after validation; Supabase errors are only logged.
  - `RESET_SENT_MESSAGE = "If there's an account for that email, we've sent a link to reset your
    password. It works for one hour."`
- `redirectTo` is `new URL("/auth/confirm?next=/reset-password", siteUrl())`.
- The templates link `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`
  and `...&type=email&next=/today`. They are plain, short, with OneJoy wording.

**config.toml:**
- `site_url = "http://localhost:3000"`.
- `additional_redirect_urls` add `"http://localhost:3000/**"` (keep the existing entries).
- `[auth.rate_limit] email_sent = 100`.
- `[auth.email.template.recovery]` (`subject = "Reset your OneJoy password"`,
  `content_path = "./supabase/templates/recovery.html"`).
- `[auth.email.template.confirmation]` (`subject = "Confirm your OneJoy account"`, the same pattern).
- Keep `enable_confirmations = false` locally. The existing e2e sign-up helpers need an instant session.
  This is a Ruling against the spec's builder note; ledger it.

- [ ] **Step 1: Write failing e2e tests** (local Supabase; Mailpit API at
  `http://127.0.0.1:54324/api/v1/messages`).
  - `"forgot password says the same for any email"`: submit an unknown email, then `"  " +
    knownEmail.toUpperCase() + " "`, then the demo email if `DEMO_EMAIL` is set. Each shows exactly
    `RESET_SENT_MESSAGE`.
  - `"a known email gets a reset link"`: sign up, sign out, request a reset. A Mailpit message to that
    address contains `type=recovery`.
  - `"sign-in links to forgot password"`.
- [ ] **Step 2:** Run the e2e file. Expected: FAIL.
- [ ] **Step 3:** Implement. Restart local Supabase so the config change is picked up
  (`npx supabase stop && npx supabase start`).
- [ ] **Step 4:** Run it again. Expected: PASS.
- [ ] **Step 5:** Commit with the message `feat(auth): forgot password`.

### Task 7: Reset password, only from a reset link (#64, part 2)

**Files:**
- Create:
  - `src/app/(auth)/reset-password/page.tsx`;
  - `src/lib/recovery.ts`.
- Modify:
  - `src/app/(auth)/actions.ts` (add `resetPassword`);
  - `src/app/(auth)/auth-forms.tsx` (add `ResetPasswordForm`, using `NewPasswordField`);
  - `src/app/auth/confirm/route.ts` (on failure with `type=recovery`, redirect to
    `/forgot-password?expired=1`);
  - `src/lib/supabase/proxy.ts` (`PUBLIC_PATHS` adds `/reset-password`; it is not in `AUTH_PAGES`).
- Test:
  - `tests/e2e/auth-launch.spec.ts`;
  - `tests/unit/recovery.test.ts`.

**Interfaces:**
- Produces:
  - `isRecoverySession(claims: { amr?: { method: string; timestamp: number }[] } | null | undefined,
    nowSec?: number): boolean`. True when some entry has `method === "recovery"` and
    `nowSec - timestamp <= 3600`.
  - `resetPassword(_: AuthState, form: FormData): Promise<AuthState>`.
- `resetPassword` does these steps in order:
  1. `getClaims()`; if `!isRecoverySession`, return `{ error: EXPIRED_MESSAGE }`.
  2. Parse `{ password }` with the sign-up password rule.
  3. Run `leakedPasswordError`.
  4. `updateUser({ password })`.
  5. `signOut({ scope: "others" })`.
  6. `redirect("/today")`.
- `EXPIRED_MESSAGE = "That reset link has expired or was already used. Ask for a new one."`
- The page server-renders the form only when `isRecoverySession`. Otherwise it shows `EXPIRED_MESSAGE`
  with a link to `/forgot-password`. `/forgot-password?expired=1` shows the same message above its
  form.
- First step: verify locally that a `type=recovery` `verifyOtp` session's claims include
  `amr[].method === "recovery"`.
  - If not, switch to the spec's fallback: a 15-minute httpOnly marker cookie set in `/auth/confirm`
    and checked against `claims.sub`.
  - Keep the `isRecoverySession` name and ledger the Ruling.

- [ ] **Step 1: Write failing unit tests** for `isRecoverySession`:
  - recovery entry at `now - 60` gives true;
  - at `now - 4000` gives false;
  - only `password` gives false;
  - `null` gives false.
- [ ] **Step 2: Write failing e2e tests.**
  - `"a reset link lets you set a new password"`: sign up → sign out → request reset → open the
    Mailpit link → set `New-Pass-4567` → land on `/today` → sign out → the old password fails → the new
    one works.
  - `"the same reset link can't be used twice"`: open it again and see `EXPIRED_MESSAGE`.
  - `"a normal signed-in session can't use the reset page"`: sign up (password session), `goto
    ("/reset-password")`, see `EXPIRED_MESSAGE`, and no password field.
  - `"resetting signs out your other devices"`: context A is signed in with a password; context B
    resets through the link; context A reloads `/today` and lands on `/sign-in` (within the token-
    refresh window; if access-token lifetime makes this flaky, assert via `auth.admin` that sessions
    count = 1 using `SUPABASE_SECRET_KEY` as `smoke.spec.ts:101` does).
  - `"reset refuses a leaked password"` with `Pwned-Test-123`.
- [ ] **Step 3:** Run the unit and e2e tests. Expected: FAIL.
- [ ] **Step 4:** Implement.
- [ ] **Step 5:** Run `npx vitest run` and the e2e file. Expected: PASS.
- [ ] **Step 6:** Commit with the message `feat(auth): reset password, only from a reset link; signs out
  other devices`.

### Task 8: The owner's dashboard steps (#65)

**Files:**
- Create: `docs/launch/dashboard-steps.md`

- [ ] **Step 1:** Write the steps from the spec's "Owner's dashboard steps" section as numbered,
  click-by-click instructions.
  - Exact Gmail SMTP values: host `smtp.gmail.com`, port `465`, username = the Gmail address,
    password = the 16-character app password, sender name `OneJoy`.
  - Template text copied from `supabase/templates/*.html`.
  - The production `.vercel.app` URL is written as a placeholder the owner fills in.
  - A test checklist.
- [ ] **Step 2:** Commit with the message `docs(launch): dashboard steps for email and sign-in links`.

---

## PR C — Database (`git switch -c fix/db-advisors origin/main`)

### Task 9: Advisor fixes (#69, #70)

**Files:**
- Create:
  - `supabase/migrations/20261208000016_advisor_fixes.sql`;
  - `supabase/tests/database/13_advisor_fixes.test.sql`.

**Migration:**
- `alter function public.week_start(date) set search_path = '';`
- `alter function public.is_valid_timezone(text) set search_path = '';` Its body references
  `pg_timezone_names` unqualified, so re-create it with `pg_catalog.pg_timezone_names`.
- 15 indexes, one per foreign key, named `<table>_<column>_idx`, each
  `create index if not exists ... on public.<table> (<column>)`:

  | Table | Columns |
  | --- | --- |
  | `blocks` | `blocked_id` |
  | `comments` | `removed_by` |
  | `group_invites` | `created_by`, `group_id` |
  | `groups` | `owner_id` |
  | `moderation_actions` | `actor_id`, `target_user_id` |
  | `notices` | `user_id` |
  | `posts` | `removed_by` |
  | `reactions` | `user_id` |
  | `reports` | `comment_id`, `post_id`, `reporter_id`, `resolved_by`, `target_user_id` |

  Check each column name against the table definition first.
- Drop and re-create the 6 policies with `(select auth.uid())`, with the same command, role and meaning:

  | Policy | Table | Definition |
  | --- | --- | --- |
  | `"own goal history"` | `goal_history` | select, `user_id = (select auth.uid())` |
  | `"own check-ins"` | `check_ins` | select, `user_id = (select auth.uid())` |
  | `"own blocks"` | `blocks` | select, `blocker_id = (select auth.uid())` |
  | `"own notices"` | `notices` | select, `user_id = (select auth.uid())` |
  | `"see your own global shares"` | `global_shares` | select, `user_id = (select auth.uid())` |
  | `"users update own profile"` | `profiles` | update, using `id = (select auth.uid()) and not public.am_demo()`, with check `id = (select auth.uid())` |

  First check that no later migration redefined these policies (`grep -n "create policy" supabase/migrations`).

- [ ] **Step 1: Write the failing pgTAP test.**
  - `has_index` for each of the 15.
  - For both functions, `proconfig` contains `search_path=""`.
  - For each of the 6 policies, `pg_policies.qual` (and `with_check` for profiles) matches
    `'\(\s*SELECT auth\.uid\(\)'` (case-insensitive).
  - `week_start('2026-12-10') = '2026-12-07'`.
  - `is_valid_timezone('Australia/Sydney')` is true and `is_valid_timezone('Nowhere/X')` is false.
- [ ] **Step 2:** Run `npm run test:db` (local Supabase up). Expected: FAIL in `13_advisor_fixes`.
- [ ] **Step 3:** Write the migration. Run `npx supabase db reset`.
- [ ] **Step 4:** Run `npm run test:db`, then `npx playwright test tests/e2e/security.spec.ts`.
  Expected: all PASS, and the earlier RLS tests are unchanged.
- [ ] **Step 5:** Commit with the message `fix(db): lock search_path, index foreign keys, cheaper RLS
  checks`.

The live apply happens only after the owner's explicit OK, via the Supabase MCP `apply_migration` with
the same SQL. Then re-run both advisors.
