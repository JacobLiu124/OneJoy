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

test("both pages cover debates", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.locator("main")).toContainText("only while a report about it is open");
  await expect(page.locator("main")).toContainText("Drafts and votes to remove a teammate");
  await expect(page.locator("main")).toContainText(
    "reminders when your team is running out of time in a debate",
  );
  await expect(page.locator("main")).toContainText("turn those off in Settings");
  await expect(page.locator("main")).toContainText("which debate reminders we emailed you, for 30 days");
  await page.goto("/terms");
  await expect(page.getByRole("heading", { name: "Debates" })).toBeVisible();
  await expect(page.locator("main")).toContainText("30 days' probation");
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

test("robots.txt is public and keeps crawlers out of the app", async ({ request }) => {
  const res = await request.get("/robots.txt", { maxRedirects: 0 });
  expect(res.status()).toBe(200);
  const body = await res.text();
  expect(body).toContain("Disallow: /today");
  expect(body).toContain("Disallow: /auth/");
  expect(body).toContain("Sitemap:");
});

test("the sitemap lists the public pages", async ({ request }) => {
  const res = await request.get("/sitemap.xml", { maxRedirects: 0 });
  expect(res.status()).toBe(200);
  const body = await res.text();
  for (const path of ["/privacy", "/terms"]) expect(body).toContain(`${path}</loc>`);
});

test("the share image is a PNG anyone can fetch", async ({ request }) => {
  const res = await request.get("/opengraph-image", { maxRedirects: 0 });
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/png");
});

test("the landing page points link previews at the share image", async ({ page }) => {
  await page.goto("/");
  const og = await page.locator('meta[property="og:image"]').first().getAttribute("content");
  expect(og).toMatch(/^https?:\/\/[^/]+\/opengraph-image/);
  await expect(page.locator('meta[name="twitter:image"]').first()).toHaveAttribute(
    "content",
    /twitter-image/,
  );
});

test("the legal pages say what moderation records keep after deletion", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.locator("main")).toContainText("usernames involved and a copy of the reported text");
  await page.goto("/terms");
  const terms = page.locator("main");
  await expect(terms).toContainText("copy of a reported post or comment");
  await expect(terms).not.toContainText("post, comment or person");
});
