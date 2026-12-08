# Landing page: "One Day"

Date: 2026-12-08. Status: draft for approval.

## Why

The current landing page (`src/app/page.tsx`) is a heading, two buttons and four feature lines. It
doesn't show the app, and it doesn't say the one thing that sets OneJoy apart: it is a
**Bible-reading companion, not a replacement**. Your Bible stays open; OneJoy keeps you company.

The mockup chosen after three concepts is **B, "One Day"** (`docs/design/landing/b-one-day.html`, as
of commit 0b773ec). It tells one reading day by scroll: the words scroll on the left while one app
window stays pinned on the right and changes with them. It ends on the nativity under the OneJoy
star and Nehemiah 8:10. **The mockup is the source of truth for look, copy, timing and behaviour.**
Where this doc and the mockup differ, this doc wins.

## Goals

- Rebuild the mockup as the real `/` route, matching it in both light and dark mode, on desktop and
  phone.
- Build it from our own components and tokens (`Logo`/`Star`, `LinkButton`, `ThemeToggle`,
  `DemoButton`, the `.mark` highlighter, the Margin Notes theme in `globals.css`).
- Use the **motion** library (`motion` package, `motion/react`) for the animations, as the user
  asked.
- Keep the copy exactly as in the mockup, including the ESV Colossians 3:16 in the hero (an approved
  exception: everything else quotes the NIV).

## Non-goals

- No new app features, routes or data. The page is static: no database calls.
- No real screenshots; the window scenes are drawn in HTML/CSS as in the mockup.
- No social-share image yet (the mockup has none either). Title, description and Open Graph text do
  ship.

## Anti-goals

- It must not look templated or "vibe coded". The fork's pass in 0b773ec removed those tells (three
  corner sizes, a 4px spacing scale, no looping animations apart from the beam glint, highlight only
  on the hero line and "joy"). Don't add them back.
- It must not hurt the app: the star scrollbar and hidden native scrollbar apply to `/` only.
- It must not break for people who prefer reduced motion: everything shows in its end state.

## Decisions

| Question | Decision | Who |
| --- | --- | --- |
| Quote card in the "Say what stood out" scene | A **drawn copy** of YouVersion's card (as in the mockup), no network call | User |
| "Try the demo" | **Show it** next to Get started, using the existing `DemoButton`, only when `DEMO_EMAIL`/`DEMO_PASSWORD` are set (as the current page does) | User |
| Theme switch | The existing **`ThemeToggle` in the header**, next to Sign in | User |
| How the toggle looks | A new compact `variant="icon"` on `ThemeToggle`: one round 44px icon button (sun in dark mode, moon in light) that switches light ↔ dark and saves the choice. Same on phones, so logo + toggle + Sign in fit at 375px. The existing variants are unchanged | Builder's call |
| Typing caret | Blinks only while typing, then disappears (no endless loop) | Builder's call |
| Animation library | `motion` for entrances, scene changes, the FAQ and the star indicator | User |
| Hero verse | Colossians 3:16 **ESV**, italic | User (earlier) |
| Paper scene text | Psalm 23 in the NIV, italic, as in the mockup | Builder's call, follows the NIV rule |
| Links | Get started → `/sign-up`, Sign in → `/sign-in`, logo → `/`, Privacy → `/privacy` | User (earlier) |

## Approaches considered

1. **React components with `motion`** (chosen). Each section is a component; the pinned window is a
   client component that tracks the active step; scenes animate with `motion`'s `AnimatePresence`,
   `useInView` and `useScroll`. Static parts (copy, nativity SVG, FAQ text) render on the server.
   Fits the codebase and the user's ask.
2. **Paste the mockup's CSS and vanilla JS into a client page.** Fastest, but it duplicates tokens
   the app already has, bypasses our components, and leaves untyped DOM scripting in the app.
3. **CSS-only animations plus small client islands, no motion.** Lightest bundle, but the user asked
   for motion, and the replaying scenes and FAQ need JavaScript anyway.

## What gets built

Files live under `src/app/(landing)/` or `src/components/landing/` (builder's call), with `page.tsx`
at `/` staying a server component that composes them.

1. **Header**: `Logo` (star in ink in light mode, yellow in dark), `ThemeToggle`, and Sign in as a
   secondary `LinkButton` with a 1.5px yellow border.
2. **Hero**: eyebrow "A BIBLE-READING COMPANION", the heading with "We'll keep you company." in the
   highlighter (sweeps in on load), the paragraph, the ESV verse, Get started (+ demo button), and the
   "SCROLL THROUGH A DAY ↓" cue.
3. **The day** (client): five steps (6:40 AM to 9:40 PM) and the pinned window with a clock and five
   scenes, as in the mockup:
   - 0 paper Bible (Psalm 23, highlighter sweep over v4, "YOUR BIBLE · NOT OURS" pill);
   - 1 Today: Log Read is pressed, a ripple, it becomes "Read today ✓", the readbox and today's dot
     fill;
   - 2 reflection typed with `@psalm23:4`, which becomes a link, then the drawn card appears;
   - 3 group post, prayer count rolls 2 → 6;
   - 4 Your Bible: 66 cells fill in random order, yellow then green, book and chapter counters.

   The step nearest the middle of the viewport is active (on phones the window is pinned over the top
   half and the active line is lower, as in the mockup). Each scene **replays every time** its step
   becomes active again, and stops cleanly if you scroll away mid-animation.
4. **Night**: the nativity SVG (paths copied from the mockup), themed by the `--n-*` variables: night
   sky in dark mode, white with navy ink in light mode, a solid yellow manger light in light mode.
   On entering: star scales in, the beam falls, the manger lights, rays open; only the glint down the
   beam loops. Replays each time the section comes back into view. Then "The **joy** of the LORD is
   your strength." / NEHEMIAH 8:10 / Get started.
5. **FAQ** "Before you sign up": four questions, first open; answers open and close smoothly in
   either direction, even mid-animation. Keep native `<details>`/`<summary>` (or an equivalent with
   correct `aria-expanded`) so it works without JavaScript.
6. **Footer**: "ONEJOY · A BIBLE-READING COMPANION" and "Scripture from the NIV via YouVersion ·
   Privacy".
7. **Star scroll indicator** (client, desktop > 860px only): the OneJoy star travels down a dotted
   trail at the right edge as you scroll, trail yellow behind it and faded around it, spinning once
   over the page, and comes to rest over a small manger whose baby glows at the bottom. It can be
   dragged to scroll. The native scrollbar is hidden on `/` only; on phones the native scrollbar
   stays and the indicator is hidden. `aria-hidden`, since keyboard and wheel scrolling still work.
8. **Metadata**: title "OneJoy · A Bible-reading companion", the mockup's description and Open Graph
   text.

## Constraints

- Next.js 16 App Router: read `node_modules/next/dist/docs/` before writing code (per `AGENTS.md`).
- Tailwind v4 with `dark:` = `[data-theme="dark"]`; use the existing tokens (`bg-bg`, `text-ink`,
  `text-muted`, `border-line`, `sun-*`, `done`, `font-display`, `font-mono`). Page-specific CSS (the
  nativity variables, the trail mask) can live in a CSS module.
- Fonts come from `next/font` in the root layout; don't load Google Fonts again.
- Every change works in light and dark mode. Theme changes apply instantly with no reload.
- `prefers-reduced-motion`: no movement; scenes show their end state, the highlighter is drawn, the
  nativity is lit, the FAQ opens instantly.
- Signed-in visitors still see the landing page at `/` (the proxy only redirects auth pages). No
  change to that.
- CI runs `prettier --check .`, lint, unit tests and CodeQL. No `innerHTML` with read-back text.

## Testing

- Update or add a Playwright check that `/` renders the hero heading, Get started links to
  `/sign-up`, Sign in to `/sign-in`, and the FAQ opens.
- Check by eye in the browser: desktop and phone widths, light and dark, reduced motion, scrolling
  down and back up (scenes and nativity replay), dragging the star.

## Left to the builder

File layout, how the window's scenes are split into components, how timings map onto motion
(match the mockup's feel, not its exact CSS), and whether the nativity SVG lives in its own file.
