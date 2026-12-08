import { expect, test } from "@playwright/test";

// The landing page is static: these run without signing anyone up.

test("hero and header", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Your Bible stays open. We'll keep you company.",
  );
  await expect(page.getByRole("link", { name: "Get started" }).first()).toHaveAttribute("href", "/sign-up");
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
  await expect(page.getByText("COLOSSIANS 3:16 · ESV")).toBeVisible();

  const html = page.locator("html");
  const before = await html.getAttribute("data-theme");
  await page.getByRole("button", { name: /Switch to (dark|light) mode/ }).click();
  await expect(html).toHaveAttribute("data-theme", before === "dark" ? "light" : "dark");
});

/** Scrolls a step's heading to the middle of the screen, where it becomes the active step. */
async function toStep(page: import("@playwright/test").Page, title: string) {
  await page.getByRole("heading", { name: title }).evaluate((el) => el.scrollIntoView({ block: "center" }));
}

test("the day changes the window", async ({ page }) => {
  await page.goto("/");
  const clock = page.getByTestId("window-clock");
  await toStep(page, "Tap Log Read.");
  await expect(clock).toHaveText("6:58 AM");
  await toStep(page, "Watch your Bible fill in.");
  await expect(clock).toHaveText("9:40 PM");
});

test("scenes replay each time their step comes back", async ({ page }) => {
  await page.goto("/");
  const window = page.getByTestId("window-clock").locator("../..");
  await toStep(page, "Tap Log Read.");
  await expect(window.getByText("Read today ✓")).toBeVisible({ timeout: 3000 });
  await toStep(page, "Open your own Bible.");
  await expect(page.getByTestId("window-clock")).toHaveText("6:40 AM");
  await toStep(page, "Tap Log Read.");
  await expect(window.getByText("Log Read", { exact: true })).toBeVisible();
  await expect(window.getByText("Read today ✓")).toBeVisible({ timeout: 3000 });
});

test("Your Bible fills to exactly 66 books and 1,189 chapters", async ({ page }) => {
  await page.goto("/");
  await toStep(page, "Watch your Bible fill in.");
  await expect(page.getByText("66 of 66 books")).toBeVisible({ timeout: 8000 });
  await expect(page.getByText("of 1,189 chapters read")).toHaveText("1,189 of 1,189 chapters read");
});

test("the night follows the theme", async ({ page }) => {
  await page.goto("/");
  const night = page.getByRole("region", { name: "The joy of the LORD is your strength." });
  await night.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await expect(page.getByText("NEHEMIAH 8:10")).toBeVisible();
  const paint = () =>
    night.evaluate((el) => getComputedStyle(el).backgroundImage + getComputedStyle(el).backgroundColor);
  const before = await paint();
  await page.getByRole("button", { name: /Switch to (dark|light) mode/ }).click();
  await expect.poll(paint).not.toBe(before);
});

test("FAQ answers open and close", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Yes. No ads, no subscription, nothing to unlock.")).toBeVisible();
  const answer = page.getByText("Only the groups you pick, or the global thread if you choose it.", {
    exact: false,
  });
  await expect(answer).toBeHidden();
  await page.getByText("Who sees what I post?").click();
  await expect(answer).toBeVisible();
  await page.getByText("Who sees what I post?").click();
  await expect(answer).toBeHidden();
});

test("the star scroll indicator, on the landing page only", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const journey = page.locator("[data-journey]");
  await expect(journey).toBeVisible();
  const scrollbar = () => page.evaluate(() => getComputedStyle(document.documentElement).scrollbarWidth);
  await expect.poll(scrollbar).toBe("none");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(journey).toHaveAttribute("data-home", "true");
  await page.getByRole("link", { name: "Get started" }).last().click();
  await expect(page).toHaveURL(/\/sign-up$/);
  await expect.poll(scrollbar).not.toBe("none");
});

test("phone: header on one row, no star indicator, no sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const header = page.getByRole("banner");
  const middle = async (l: import("@playwright/test").Locator) => {
    const b = (await l.boundingBox())!;
    return b.y + b.height / 2;
  };
  const logo = await middle(header.getByRole("link", { name: "OneJoy" }));
  const toggle = await middle(header.getByRole("button", { name: /Switch to (dark|light) mode/ }));
  const signIn = await middle(header.getByRole("link", { name: "Sign in" }));
  expect(Math.abs(toggle - signIn)).toBeLessThan(8);
  expect(Math.abs(logo - signIn)).toBeLessThan(8);
  await expect(page.locator("[data-journey]")).toBeHidden();
  for (const title of ["Tap Log Read.", "Watch your Bible fill in."]) {
    await toStep(page, title);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("reduced motion shows every end state at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await toStep(page, "Tap Log Read.");
  await expect(page.getByText("Read today ✓")).toBeVisible({ timeout: 1000 });
  await page.getByRole("heading", { name: "The joy of the LORD is your strength." }).scrollIntoViewIfNeeded();
  await expect.poll(() => page.locator(".n-star").evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
});

test("reduced motion: the hero holds still and the Psalm 23 highlight is drawn", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const h1 = page.getByRole("heading", { level: 1 });
  expect(await h1.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
  await toStep(page, "Open your own Bible.");
  // Reaching the step replays its scene, so for a moment the old copy is still fading out:
  // every copy on screen must have the highlight drawn.
  await expect
    .poll(() =>
      page.locator(".lp-pen").evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundSize)),
    )
    .toEqual(expect.arrayContaining(["100% 80%"]));
  const sizes = await page
    .locator(".lp-pen")
    .evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundSize));
  expect(sizes.every((s) => s === "100% 80%")).toBe(true);
});

test("a scene you leave stops at once", async ({ page }) => {
  await page.goto("/");
  await toStep(page, "Watch your Bible fill in.");
  await page.waitForTimeout(400);
  await toStep(page, "Your group prays with you.");
  const filled = () => page.locator(".lp-scene i.bg-done, .lp-scene i.bg-sun-500").count();
  await page.waitForTimeout(60);
  const a = await filled();
  await page.waitForTimeout(350);
  expect(await filled()).toBe(a);
});

test("Your Bible replays when you come back from below", async ({ page }) => {
  await page.goto("/");
  await toStep(page, "Watch your Bible fill in.");
  await expect(page.getByText("66 of 66 books")).toBeVisible({ timeout: 8000 });
  await page.getByRole("heading", { name: "Before you sign up" }).evaluate((el) => el.scrollIntoView());
  await toStep(page, "Watch your Bible fill in.");
  await expect(page.getByText("66 of 66 books")).toBeHidden({ timeout: 1500 });
  await expect(page.getByText("66 of 66 books")).toBeVisible({ timeout: 8000 });
});

test("the hero shows before any script runs", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await page.waitForTimeout(1500);
  const h1 = page.getByRole("heading", { level: 1 });
  expect(await h1.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  await context.close();
});

test("the hero keeps to the heading, the verse and the buttons", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Read your Bible whichever way you do.")).toHaveCount(0);
  await expect(page.getByText("A BIBLE-READING COMPANION", { exact: true })).toHaveCount(0);
  await expect(page.getByText("COLOSSIANS 3:16 · ESV")).toBeVisible();
});

test("the nativity's hills run edge to edge on a wide screen", async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1200 });
  await page.goto("/");
  await page.locator(".lp-night").evaluate((el) => el.scrollIntoView({ block: "center" }));
  for (const part of [".n-hill", ".n-ground"]) {
    const box = await page.locator(part).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right };
    });
    expect(box.left).toBeLessThanOrEqual(0);
    expect(box.right).toBeGreaterThanOrEqual(2560);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
