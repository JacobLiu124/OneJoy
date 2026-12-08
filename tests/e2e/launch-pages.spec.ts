import { type Browser, expect, type Page, test } from "@playwright/test";

const run = Date.now().toString(36);

async function signUp(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/sign-up");
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Username").fill(`${name.toLowerCase()}_${run}`);
  await page.getByLabel("Email").fill(`${name.toLowerCase()}_${run}@e2e.local`);
  await page.getByLabel("Password").fill("e2e-password-123");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/today$/);
  return page;
}

test("an unknown page shows OneJoy's not-found page", async ({ browser }) => {
  const page = await signUp(browser, "Nia");
  const res = await page.goto("/no-such-page");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This page isn't here" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Go to Today" })).toHaveAttribute("href", "/today");
});

test("a crash shows the error page without details", async ({ page }) => {
  await page.goto("/e2e-throw");
  await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("e2e-boom");
});

test("terms name NSW law, 16+ and the contact", async ({ page }) => {
  await page.goto("/terms");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Terms of use");
  const body = page.locator("main");
  await expect(body).toContainText("New South Wales");
  await expect(body).toContainText("16 or older");
  await expect(body.getByRole("link", { name: /@gmail\.com$/ }).first()).toBeVisible();
});

test("privacy lists who handles data", async ({ page }) => {
  await page.goto("/privacy");
  const body = page.locator("main");
  for (const text of [
    "Tokyo",
    "Supabase",
    "Vercel",
    "Gmail",
    "YouVersion",
    "installation ID",
    "16 or older",
  ]) {
    await expect(body).toContainText(text);
  }
  await expect(body.getByRole("link", { name: /@gmail\.com$/ }).first()).toBeVisible();
});

test("sign-up asks for 16+ and agreement to the terms and privacy note", async ({ page }) => {
  await page.goto("/sign-up");
  const label = page.locator("label").filter({ has: page.getByRole("checkbox") });
  await expect(label).toContainText("I'm 16 or older and I agree to the terms and privacy note");
  await expect(label.getByRole("link", { name: "terms" })).toHaveAttribute("href", "/terms");
  await expect(label.getByRole("link", { name: "privacy note" })).toHaveAttribute("href", "/privacy");
});

test("the landing footer links to the terms", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("footer").getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
});
