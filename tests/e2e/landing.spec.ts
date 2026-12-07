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
