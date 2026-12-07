# Landing Page "One Day" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended)
> or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`)
> syntax for tracking.

**Goal:** Replace `src/app/page.tsx` with the "One Day" landing page from
`docs/design/landing/b-one-day.html`, built from our components with the `motion` library.

**Architecture:** `page.tsx` stays a server component that composes section components in
`src/components/landing/`. Only the interactive parts are client components (the day/window, the
nativity's in-view trigger, the FAQ, the star indicator, the hero highlighter). Pure logic (shuffle,
scroll progress, drag mapping, chapter data) lives in `src/lib/landing.ts` and is unit-tested.
Page-only CSS (nativity variables, trail mask, scene details) lives in
`src/components/landing/landing.module.css`.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind v4, `motion` (v12+, imported from
`motion/react`), Vitest (node), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-08-landing-page-design.md`. The mockup
`docs/design/landing/b-one-day.html` (+ `shared.css`, `shared.js`) is the source for copy, SVG paths,
colours and timings.

## Global Constraints

- Read `node_modules/next/dist/docs/` for anything App Router-specific before writing it (AGENTS.md).
- Copy is verbatim from the mockup. Hero verse is Colossians 3:16 **ESV**, italic, cite
  `COLOSSIANS 3:16 · ESV`. Paper scene is Psalm 23 NIV, italic.
- Links: Get started → `/sign-up`, Sign in → `/sign-in`, logo → `/`, Privacy → `/privacy`.
- Every element works in light and dark (`[data-theme]`); theme switches apply live.
- `prefers-reduced-motion: reduce` → no movement; every scene, the highlighter, the nativity and the
  FAQ show their end state immediately (`useReducedMotion` from motion).
- No looping animation except the glint down the beam. The typing caret blinks only while typing.
- Native scrollbar hidden and the star indicator shown **only on `/` and only above 860px**.
- No `innerHTML`/`dangerouslySetInnerHTML` with page text. No database calls on `/`.
- Fonts from the root layout's `next/font` variables (`font-display`, `font-mono`, `font-sans`); no
  Google Fonts import.
- CI: `npx prettier --check .`, `npm run lint`, `npm test`, `npx tsc --noEmit`.

## Review Focus

1. Scrolling back up then down: each window scene and the nativity replay from the start, and a scene
   left mid-animation stops (no counters jumping, no two scenes animating). → Task 4 e2e checks the
   Log Read scene resets.
2. Theme toggled while on the nativity: colours change at once, no reload. → Task 5 e2e toggles theme
   and checks the section background.
3. Phone width (375px): header fits on one row, window pinned at top, no star indicator, native
   scrollbar back. → Task 7 e2e at 375px.
4. Reduced motion: everything visible in end state. → Task 7 e2e with `reducedMotion: "reduce"`.
5. Leaving `/` for `/sign-up`: the native scrollbar comes back (the hide is scoped to the landing
   page). → Task 6 e2e navigates via Get started and checks `scrollbar-width`.

---

### Task 1: Dependency, logic helpers and page shell

**Files:**

- Modify: `package.json` (add `motion`)
- Create: `src/lib/landing.ts`
- Create: `tests/unit/landing.test.ts`
- Create: `src/components/landing/landing.module.css` (empty shell, filled by later tasks)
- Modify: `src/app/page.tsx` (metadata + section composition with placeholders)

**Interfaces — Produces:**

- `CHAPTERS: readonly number[]` (66 counts, Genesis→Revelation, copied from the mockup)
- `shuffled(n: number, rand?: () => number): number[]` — Fisher–Yates permutation of `0..n-1`
- `scrollProgress(scrollY: number, maxScroll: number): number` — clamped 0..1, 0 when maxScroll ≤ 0
- `dragProgress(pointerY: number, grab: number, trackTop: number, trackHeight: number): number` —
  `(pointerY - grab - trackTop) / trackHeight` clamped 0..1
- `STEPS: { clock: string; time: string; title: string; body: string }[]` (5 entries, mockup copy)

- [ ] **Step 1:** `npm install motion`.
- [ ] **Step 2: Write failing tests** in `tests/unit/landing.test.ts`:
  - `CHAPTERS` has length 66 and sums to 1189.
  - `shuffled(66)` contains each of 0..65 exactly once; `shuffled(5, () => 0)` is deterministic.
  - `scrollProgress(0, 1000) === 0`, `(500, 1000) === 0.5`, `(2000, 1000) === 1`,
    `(-50, 1000) === 0`, `(10, 0) === 0`.
  - `dragProgress(150, 0, 100, 200) === 0.25`, `(50, 0, 100, 200) === 0`, `(400, 0, 100, 200) === 1`,
    `(160, 10, 100, 200) === 0.25`.
  - `STEPS.map(s => s.clock)` equals `["6:40 AM","6:58 AM","7:02 AM","12:30 PM","9:40 PM"]`.
- [ ] **Step 3:** `npm test -- landing` → FAIL (module missing).
- [ ] **Step 4:** Implement `src/lib/landing.ts`.
- [ ] **Step 5:** `npm test -- landing` → PASS.
- [ ] **Step 6:** In `page.tsx` export `metadata` with title `OneJoy · A Bible-reading companion`
      (use `title: { absolute: ... }`), the mockup's description, and `openGraph` title/description.
      Replace the body with `<LandingHeader/> <Hero/> <Day/> <Night/> <Faq/> <LandingFooter/> <StarJourney/>`
      — create each as a stub returning a `<section>` so the page renders.
- [ ] **Step 7:** `npx tsc --noEmit` and `npm run lint` clean. Commit
      `feat(landing): motion, helpers and page shell`.

### Task 2: Header, hero, footer and the icon theme toggle

**Files:**

- Modify: `src/components/ThemeToggle.tsx` (add `variant="icon"`)
- Create: `src/components/landing/LandingHeader.tsx`, `Hero.tsx`, `LandingFooter.tsx`
- Create: `tests/e2e/landing.spec.ts`

**Interfaces — Produces:** `ThemeToggle({ variant: "icon" })` — one `button`, `aria-label`
`"Switch to dark mode"` / `"Switch to light mode"`, 44px round, lucide `Moon` in light and `Sun` in
dark; clicking calls the existing `choose()` with the opposite of the current resolved theme.

- [ ] **Step 1: Write failing e2e** `tests/e2e/landing.spec.ts` → `test("hero and header")`:
  - `page.goto("/")`; heading level 1 has text `Your Bible stays open. We'll keep you company.`
  - link `Get started` (first) has `href="/sign-up"`; link `Sign in` has `href="/sign-in"`.
  - text `COLOSSIANS 3:16 · ESV` is visible.
  - click button `/Switch to (dark|light) mode/` → `html[data-theme]` flips.
- [ ] **Step 2:** `npx playwright test landing` → FAIL. (Use the local-Supabase env overrides per the
      e2e memory; never edit `.env.local`.)
- [ ] **Step 3:** Implement the icon variant. Header: `Logo` with
      `starClassName="fill-ink dark:fill-sun-500"`, right side `ThemeToggle variant="icon"` + Sign in
      `LinkButton variant="secondary"` with `border-[1.5px] border-sun-500`. Max width 76rem,
      padding as mockup.
- [ ] **Step 4:** Hero (client, for the highlighter): eyebrow, `h1` (`font-display`,
      `clamp(3rem,7vw,6.2rem)`, leading 1) with the second sentence in `.mark` that gets the
      sweep on mount (`mark-pending` removed after first paint; drawn at once under reduced motion),
      paragraph, `<blockquote>` with `<em>` verse and `<cite>`, CTAs: `LinkButton` Get started +
      `{demo && <DemoButton/>}` (demo = `DEMO_EMAIL && DEMO_PASSWORD`, read in `page.tsx` and passed
      down), scroll cue. Entrance: fade/rise 0.6s with motion.
- [ ] **Step 5:** Footer as mockup, with `pr-14` on desktop to clear the manger.
- [ ] **Step 6:** e2e → PASS. Check by eye in both themes. Commit `feat(landing): header, hero, footer`.

### Task 3: The day — steps and pinned window (static scenes)

**Files:**

- Create: `src/components/landing/Day.tsx` (client), `src/components/landing/scenes.tsx`
- Modify: `landing.module.css`

**Interfaces — Produces:** `Day` owns `active: number` (0–4). Each scene is
`function SceneN({ run, reduced }: { run: number; reduced: boolean })`, where `run` increments every
time the step becomes active (a key change remounts the scene so it replays from its start state).

- [ ] **Step 1: Add e2e** `test("the day changes the window")`: scroll step `Tap Log Read.` to the
      middle (`scrollIntoViewIfNeeded` + `page.mouse.wheel`), expect the window clock text `6:58 AM`;
      scroll to `Watch your Bible fill in.` → clock `9:40 PM`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement: two-column grid (`1fr 1.15fr`, gap 4rem) above 860px; steps
      `min-h-[80vh]`, inactive at opacity 0.25. Active step = the step intersecting a band at the
      viewport's middle (`useInView` per step with `margin: "-45% 0px -45% 0px"`, phones
      `"-72% 0px -18% 0px"`). Pinned window: `sticky top-[12vh] h-[76vh]`, chrome with three dots and
      the clock. Scenes cross-fade with `AnimatePresence` (opacity + `y: 16`, scale 0.985, 0.55s,
      ease `[0.2,0.8,0.2,1]`). Port all five scenes' markup and styles statically (end states not
      yet animated); scene 2's YouVersion card is the drawn copy. Phone layout per mockup media query.
- [ ] **Step 4:** e2e → PASS; check by eye at desktop and 375px, both themes. Commit
      `feat(landing): the day and its pinned window`.

### Task 4: Scene animations that replay

**Files:** Modify `scenes.tsx`, `landing.module.css`; extend `tests/e2e/landing.spec.ts`.

- [ ] **Step 1: Add e2e** `test("scenes replay")`: go to step 1, expect `Read today ✓` within 3s;
      scroll to step 0 then back to step 1 → expect `Log Read` text first, then `Read today ✓` again.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement with the mockup's timings, each cancelled on unmount (cleanup clears
      timers; use `useEffect` + `animate` from motion):
  - Scene 0: highlighter sweep on v4 (1.1s after 0.5s).
  - Scene 1: wait 700ms → pressed 140ms + ripple → `Read today ✓`, readbox and today's dot.
  - Scene 2: type `"For you are with me." Not near me. ` (28ms ±) then `@psalm23:4` (70ms ±), pause
    450ms, becomes link `Psalm 23:4`, pause 500ms, card shows. Caret blinks only while typing,
    removed after.
  - Scene 3: prayer count 3→6 every 500ms with a roll-in.
  - Scene 4: cells fill in `shuffled(66)` order every 45ms (yellow), each turning green 260ms later;
    chapter and book counters follow.
  - Reduced motion: render each scene's end state directly.
- [ ] **Step 4:** e2e → PASS; watch it in the browser, scrolling up and down fast. Commit
      `feat(landing): scene animations replay on scroll`.

### Task 5: Night — the nativity and Nehemiah 8:10

**Files:** Create `src/components/landing/Night.tsx` (client) and `NativitySvg.tsx` (server-safe,
paths copied from the mockup lines 980–1116, sky stars and rays generated with the mockup's
formulas); modify `landing.module.css` with the `--n-*` variables for dark and `[data-theme=light]`.

- [ ] **Step 1: Add e2e** `test("night follows the theme")`: scroll to `The joy of the LORD is your
      strength.`; read the section's computed `background-color`/`background-image`; click the theme
      button; expect it to differ.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. `useInView(ref, { amount: 0.3 })` toggles an `in` state both ways so it
      replays. Sequence: star scale 0.2→1 (1.6s) + halo (1.6s, delay 0.6s); beam `scaleY` from top
      (1.4s, delay 0.9s, to opacity 0.55); warm + babe fade (0.8s, delay 2.1s); rays scale from
      (600,433) (1.2s, delay 2.2s); glint fades in at 2.4s and its SMIL `animateTransform` loops.
      Light mode: babe solid `#fbe106`, eyebrow muted. "joy" in `.mark`, drawn 1.8s after entering.
      Get started `LinkButton`. Reduced motion: all at end state, glint hidden.
- [ ] **Step 4:** e2e → PASS; check both themes by eye. Commit `feat(landing): the nativity`.

### Task 6: FAQ and the star scroll indicator

**Files:** Create `src/components/landing/Faq.tsx` (client), `StarJourney.tsx` (client); modify
`landing.module.css`.

**Interfaces — Consumes:** `scrollProgress`, `dragProgress` from Task 1.

- [ ] **Step 1: Add e2e:**
  - `test("faq opens and closes")`: `Is it free?` answer visible on load; click `Who sees what I
post?` → its answer visible; click again → hidden.
  - `test("star indicator")` at 1280×800: `[data-journey]` visible; scroll to bottom → it has class
    or `data-home="true"`; `getComputedStyle(document.documentElement).scrollbarWidth === "none"`;
    click first `Get started` → on `/sign-up` `scrollbarWidth` is not `"none"`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** FAQ: keep `<details>/<summary>`; on summary click, `preventDefault`, flip an
      `opening` flag, and animate the answer's height/marginTop/opacity with motion's `animate`
      (open 0.38s, close 0.3s, reversible mid-flight, `details.open=false` on close finish); marker
      `+` rotates 180° to `–`. First item open.
- [ ] **Step 4:** StarJourney: fixed `right:-6px top:5.5rem bottom:4.5rem w-[52px]`, hidden ≤860px,
      `aria-hidden`, `data-journey`, `data-home` when progress > 0.995. Progress from `useScroll()`
      `scrollYProgress` (or `scrollProgress` on rAF) into `--p`. Trail, mask fade, yellow travelled
      part, star rotation `p*360deg`, manger with glowing baby as the mockup. Drag: pointer capture,
      grab measured from the star's bounding-box centre, `scrollTo({top: dragProgress(...) * max,
behavior: "instant"})`. Hide the native scrollbar with a `<style>` rendered by this component
      (`html{scrollbar-width:none} html::-webkit-scrollbar{display:none}` inside
      `@media (min-width: 861px)`) so it unmounts with the page.
- [ ] **Step 5:** e2e → PASS; drag the star by hand in the browser. Commit
      `feat(landing): FAQ and star scroll indicator`.

### Task 7: Phone, reduced motion and the finish

**Files:** extend `tests/e2e/landing.spec.ts`; touch whatever needs fixing.

- [ ] **Step 1: Add e2e:**
  - `test("phone")` at 375×812: header logo, theme button and Sign in share one row (equal
    `boundingBox().y` within 8px); `[data-journey]` hidden; no horizontal overflow
    (`scrollWidth <= clientWidth`).
  - `test("reduced motion")` with `page.emulateMedia({ reducedMotion: "reduce" })`: go to step 1 →
    `Read today ✓` immediately (timeout 500ms); nativity star has opacity 1 on arrival.
- [ ] **Step 2:** Run, fix whatever fails, rerun → PASS.
- [ ] **Step 3:** Full check: `npx prettier --check .`, `npm run lint`, `npx tsc --noEmit`,
      `npm test`, `npx playwright test landing smoke`. Browser check: desktop + 375px × light + dark,
      no console errors; screenshots for the user.
- [ ] **Step 4:** Commit `test(landing): phone and reduced motion`.
