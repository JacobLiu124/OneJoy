# Launch readiness — design

Issues #64–#71. Date: 2026-12-08.

## Why

OneJoy is about to open to real users. Before that it must let people recover their accounts, send its
emails reliably, refuse leaked passwords, look like itself when something goes wrong, carry the legal
pages it needs, and fix the database warnings Supabase raised. The owner's three conditions: **secure**,
**not in breach of any law**, and **no hidden or surprise billing**.

## Facts that shape it

- **Who runs it:** one person, in New South Wales, Australia. The app is free.
- **Who can join:** anyone, worldwide, **aged 16 or older** (up from 13). This avoids the EU's parental
  consent rules in every member state. It also fits Australia's social media minimum age law (in force
  since 10 Dec 2025), which OneJoy may fall under because it has groups and posts.
- **Plans:** Supabase **Free**, so leaked-password protection (Pro only, US$25/mo) is not available.
  Vercel is the free plan, which is for non-commercial use only; that fits a free app. Nothing here may
  add a paid service.
- **Address:** only the `*.vercel.app` address, no custom domain.
- **Email:** a dedicated OneJoy Gmail account (2-step sign-in plus an app password) is used as Supabase's
  custom SMTP sender. It allows 500 emails a day, free. The same address is the public contact for
  privacy and legal requests. The owner creates the account and supplies the address.
- **Law:** terms are governed by the law of **New South Wales**. The privacy page is written to GDPR
  standard, because EU users can join. The Australian Privacy Act's small-business exemption probably
  covers the owner, but the page doesn't rely on it.
- **Data location:** Supabase project region is `ap-northeast-1` (Tokyo).
- **Existing accounts:** the 6 live accounts (created 25–30 Nov) are all the owner's test and demo
  accounts. No re-acceptance prompt, no acceptance record, no policy for existing under-16 accounts.
- **YouVersion card:** kept as-is (`@youversion/platform-react-ui`, in the browser). It contacts
  YouVersion directly, which sees the IP address, and stores a lasting `x-yvp-installation-id` in
  localStorage. **The owner chose to disclose this** on the privacy page rather than proxy it or ask for
  consent.

## Goals

1. Anyone who forgets their password can reset it from any device (#64).
2. Sign-up and reset refuse passwords that are known to have leaked, at no cost (#66).
3. Email links always point to OneJoy's own address, never to one taken from request headers.
4. OneJoy-styled not-found and error pages (#67).
5. A terms page and a rewritten privacy page; sign-up asks for 16+ and agreement to both (#68).
6. The two flagged functions get a fixed `search_path` (#69). The 15 unindexed foreign keys get indexes,
   and the 6 RLS policies call `(select auth.uid())` (#70).
7. Share preview image, `robots.txt`, sitemap, `metadataBase` (#71).
8. Written dashboard steps for the owner: Gmail SMTP, Site URL and redirect URLs, email templates (#65).

## Non-goals

- Password change inside Settings (there is none today; not adding one).
- MFA, passkeys, CAPTCHA.
- Age verification beyond self-declaration. eSafety's self-assessment is flagged to the owner, not built.
- Analytics or error tracking (a separate decision; it would need its own privacy wording).
- A custom domain.

## Anti-goals

- Anything that sends a password, or a whole password hash, off our server.
- A reset page that reveals whether an email has an account.
- Legal text that claims more than the app does (e.g. "we encrypt everything", "we never keep logs").
- Any dependency or service that can bill.

## Approaches

**Packaging.** Two options were considered:

- **(chosen) Three PRs:** auth, pages, database. Each is small enough to review properly. The database PR
  waits for the owner's live-DB OK without holding up the other two, and auth goes live only once the
  owner has done the dashboard steps.
- One branch and one PR: matches earlier batching, but it makes one big review, and the migration would
  gate everything.

**Leaked-password check:**

- **(chosen) Server-side HaveIBeenPwned range query** in our server actions. It's free and needs no key.
  Only the first 5 hex characters of the SHA-1 of the password leave the server, and the `Add-Padding`
  header hides how many results came back.
- Supabase Pro: costs US$25/mo. Rejected by the owner.
- Client-side check: it could be bypassed, and it would put the hash prefix in the browser for nothing.
  Rejected.

**Reset link:**

- **(chosen) Token-hash email template.** The reset email links to
  `/auth/confirm?token_hash=…&type=recovery&next=/reset-password`, which works on any device. The confirm
  route already handles `token_hash`. The sign-up confirmation template moves to the same style, for the
  same reason.
- Default PKCE `code` link: only works in the browser that asked for it. People ask on a laptop and open
  the email on a phone. Rejected.

## Design

### PR 1 — Auth (`feat/auth-launch`): #64, #66, site address

**Site address.** `siteUrl()` comes from `src/lib/site.ts` (created in PR 2, which lands first):

- Use `NEXT_PUBLIC_SITE_URL` if set.
- Otherwise use `https://${VERCEL_PROJECT_PRODUCTION_URL}` (a Vercel system variable, always present on
  Vercel).
- Otherwise use `http://localhost:3000`.

`signUp`'s `emailRedirectTo` and the new reset action use it. The header-based `siteOrigin()` is removed:
the `Origin` and `Host` headers are not ours to trust for links that go into emails.

**Leaked-password check.** Add `src/lib/pwned.ts` with
`isPwned(password, fetchImpl = fetch): Promise<boolean | null>`:

- SHA-1 of the password (node `crypto`), uppercase hex.
- `GET https://api.pwnedpasswords.com/range/{first5}` with `Add-Padding: true`.
- 2-second timeout via `AbortSignal.timeout`.
- Match on the suffix; ignore padding rows whose count is 0.
- Return `null` on any network or HTTP failure.
- **Fail open:** callers treat `null` as "not known leaked", so a HaveIBeenPwned outage can't block
  sign-up. A failure is logged with no password data.
- **Best effort, stated honestly.** The check covers OneJoy's own sign-up and reset pages. Someone who
  calls Supabase's API directly with the public key can skip it. Closing that gap would need Supabase Pro
  or the secret key on the server, and both are ruled out. No page or text claims the check is
  enforced.

Unit-tested with an injected fetch.

`signUp` and the new `resetPassword` action call it after schema validation. A hit returns this message
(copy is the builder's to polish): "This password has appeared in a data breach, so it isn't safe. Please
choose a different one."

**Forgot password.**

- `/forgot-password` lives in the `(auth)` group. The page has an email field, and its server action calls
  `resetPasswordForEmail(email, { redirectTo: siteUrl() + "/auth/confirm?next=/reset-password" })`.
- The action always answers the same way: "If there's an account for that email, we've sent a link. It
  works for one hour." Errors are logged, never shown. Supabase's own per-email rate limit applies.
- Sign-in gets a "Forgot password?" link next to the password field.

**Reset password.**

- `/reset-password` needs a session that came from a recovery link, not just any session. Otherwise
  anyone briefly holding someone's signed-in browser could set a new password without knowing the old one
  and sign the owner out everywhere.
  - The page and the action both check the access token's `amr` claim for a `recovery` method, issued
    within the last hour.
  - If local testing shows Supabase doesn't put `recovery` in `amr`, use the fallback: on
    `type=recovery`, `/auth/confirm` sets an httpOnly, `SameSite=Lax`, `Secure`, `Path=/reset-password`
    cookie. It holds a random value and lasts 15 minutes, and the server checks it against the user id
    it was issued for. The `amr` claim is preferred.
  - The cookie is cleared after a successful reset.
  - With no qualifying session, the page shows "That link has expired or was already used" and links to
    `/forgot-password`. The proxy must let a signed-out user reach `/reset-password`, so this message can
    show.
- It uses the existing `NewPasswordField`. Its action validates with the sign-up password rules, runs the
  leaked check, then calls `updateUser({ password })`.
- After a successful change it calls `signOut({ scope: "others" })`, so any other signed-in device
  (possibly the attacker's) is logged out, then redirects to `/today`.
- The route must be reachable while signed in. The `(auth)` layout or the proxy may send signed-in users
  away, so the builder checks and exempts it. `safeNext` must accept `/reset-password`.

**Confirm route.** Only the recovery marker (if the fallback is used) and the expired redirect change. The failure redirect for `type=recovery` should go to
`/forgot-password?expired=1` rather than to sign-in (builder's call on detail).

**Local config.** `supabase/config.toml` gets the same templates as live (`[auth.email.template.recovery]`
and `.confirmation` pointing at files in `supabase/templates/`), and `site_url` and the redirect URLs
include `/reset-password`. This lets e2e exercise the real flow through Inbucket/Mailpit.

**Tests.**

- Unit: `pwned` (hit, miss, padding row, timeout and HTTP error give `null`) and `siteUrl` (env
  precedence).
- e2e against local Supabase:
  - forgot password → read the mail from the local mail catcher → open the link → set a new password →
    signed in;
  - the old password no longer works;
  - an unknown email gets the same message;
  - an expired or used link shows the expired message.
- The leaked check is stubbed in e2e via an env flag (`PWNED_CHECK=off` in test only), so CI doesn't hit
  the real API. One e2e test sets a known-leaked password with the check pointed at a local stub, to
  prove the message shows.

### PR 2 — Pages (`feat/launch-pages`): #67, #68, #71

**Not-found and error pages.**

- `src/app/not-found.tsx`: a server component in the Margin Notes style, with a headline, one line and a
  button. The button goes to `/today` when signed in and `/` otherwise.
- `src/app/error.tsx` (client): "Something went wrong", a **Try again** button (`reset()`), and a link
  home. No error message or digest is shown to the user.
- `src/app/global-error.tsx`: includes its own `<html>`/`<body>` and minimal inline styling, since the
  layout failed.
- All three work in light and dark mode.

**Terms (`/terms`).** Plain-language sections:

- who runs OneJoy (an individual in NSW, Australia) and the contact address;
- 16+ only;
- your account and keeping your password safe;
- what you post: you own it, you give OneJoy a licence to show it to the people it's meant for, and you
  follow the community rules (no harassment, hate, sexual content, spam, impersonation, illegal content,
  or misquoting scripture to mislead);
- moderation: posts can be removed and accounts suspended or closed, and you can report content;
- scripture text: NIV via YouVersion, with the Biblica copyright line, not ours to relicense; the landing
  page quotes ESV;
- the service is free and provided "as is", within what Australian Consumer Law allows, which can't be
  excluded;
- liability limited to the extent the law allows;
- we may change these terms and will note the date;
- NSW governing law;
- you can stop at any time and delete your account in Settings.

**Privacy (`/privacy`, rewritten).**

- Who is responsible, and the contact address.
- What we collect: the current list, plus server logs our hosts keep (IP address, browser) for security.
- Why: to run the account and the features you use, and for security. Under GDPR the legal bases are
  contract and legitimate interest.
- Who processes it:
  - Supabase (database and sign-in; stored in Tokyo, Japan);
  - Vercel (hosting);
  - Google (Gmail, which sends account emails);
  - YouVersion (Bible text requests — the builder checks what is sent; we believe it's only the verse
    reference).
- International transfers: data is stored outside your country.
- Retention: kept until you delete your account; moderation records are kept without your account
  attached (as today).
- Your rights: access, correction, deletion (in Settings), export on request by email, objection, and a
  complaint to your local regulator (OAIC in Australia; your national authority in the EU or UK).
- Cookies and device storage:
  - OneJoy's own sign-in cookies, which are strictly necessary.
  - When you view a Bible passage, YouVersion's card stores an installation ID in your browser and
    YouVersion receives your IP address; YouVersion's privacy policy is linked.
  - Theme and text-size preferences, if they're stored locally.
  - No ads, no analytics, no tracking by OneJoy.
- Age 16+.
- No selling data, no ads.
- A "Last updated" date.

**Sign-up.**

- The checkbox becomes: "I'm 16 or older and I agree to the terms and privacy note", with both linked.
- `signUpSchema` (`ageConfirmed`) error copy is updated to match.
- Footer links: the landing footer and the auth layout link to Privacy and Terms.

**Shared file.** PR 2 creates `src/lib/site.ts` (`siteUrl()` and `CONTACT_EMAIL`) and lands before
PR 1, which builds on it.

**Contact address.** `CONTACT_EMAIL` lives in `src/lib/site.ts`. The PR cannot ship until the owner gives
the Gmail address; the builder uses an obvious `TODO` value and a unit test that fails while it is
unset.

**Sharing and search.**

- `metadataBase: new URL(siteUrl())` in the root layout.
- `src/app/opengraph-image.tsx` via `next/og`, generated at build time: a 1200×630 card with the OneJoy
  wordmark, the highlighter-yellow mark and one line. A `twitter-image` re-exports it.
- `src/app/robots.ts` allows `/`, `/privacy` and `/terms`, and disallows the signed-in app routes and
  `/auth/`.
- `src/app/sitemap.ts` lists `/`, `/privacy` and `/terms`.
- Next 16 file conventions are checked in `node_modules/next/dist/docs/` first.

**Tests.** e2e:

- `/nonexistent` shows the OneJoy not-found page with status 404;
- the error boundary renders (via a test-only route that throws, enabled only when `E2E=1`, or the
  builder's equivalent);
- `/terms` and `/privacy` render, with the contact address;
- sign-up shows the 16+ wording;
- `/robots.txt` and `/sitemap.xml` return the expected entries;
- `/opengraph-image` returns a PNG.

### PR 3 — Database (`fix/db-advisors`): #69, #70

One migration, `supabase/migrations/<ts>_advisor_fixes.sql`:

- `alter function public.week_start(...) set search_path = ''` and the same for
  `public.is_valid_timezone(...)`, with schema-qualified names in the bodies where needed (the function
  may need re-creating).
- One `create index if not exists` per unindexed foreign key named by the performance advisor (15). The
  builder re-runs the advisor against local Supabase to get the exact list.
- The 6 RLS policies (goal_history, check_ins, blocks, notices, profiles, global_shares) are dropped and
  re-created with `(select auth.uid())`, keeping the same meaning.

**Tests.** The existing security and RLS e2e plus unit tests stay green. After `supabase db reset`
locally, the security and performance advisors no longer list these items.

**Live:** applied only after the owner says so explicitly (standing rule).

### Owner's dashboard steps

Written to `docs/launch/dashboard-steps.md` in PR 1.

1. Create the OneJoy Gmail account, turn on 2-step sign-in, and create an app password.
2. Supabase → Auth → SMTP:
   - host `smtp.gmail.com`, port 465, the Gmail address, the app password;
   - sender name "OneJoy";
   - raise the email rate limit to fit (well under Gmail's 500 a day).
3. Supabase → Auth → URL Configuration:
   - Site URL is the production `.vercel.app` address;
   - redirect URLs are that address plus `/**`. Remove localhost entries from the live project if present.
4. Supabase → Auth → Email Templates: paste the "Confirm signup" and "Reset password" templates from
   `supabase/templates/`.
5. Confirm "Confirm email" is on.
6. Send a test sign-up and a test reset to a real inbox.
7. Optional: run eSafety's social media minimum age self-assessment.

## Builder notes (settled)

- Local `config.toml` turns on email confirmation and raises the email rate limit for e2e.
- The proxy's public paths add `/forgot-password`, `/reset-password`, `/terms`, `/robots.txt`,
  `/sitemap.xml` and the OG and Twitter image routes.
- The demo account's `protect_demo_account` trigger blocks resets. The forgot-password action answers the
  same as for any email; there's no special message.

## Left to the builder

Exact copy within the tone above, page layouts within Margin Notes, file names, test structure, and how
the error-page test triggers an error.

## Order

PR 3 (database) ships any time. PR 2 (pages) ships once the Gmail address is known. PR 1 (auth) builds on
PR 2 and works only after dashboard steps 1–4, so the owner does those, then PR 1 merges.
