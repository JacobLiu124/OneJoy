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
