import { type Browser, expect, type Locator, type Page, test } from "@playwright/test";

const run = Date.now().toString(36);

async function signUp(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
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

const centreX = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return b.x + b.width / 2;
};

test("the sidebar stays on screen when something (like a passage popup) runs past the page", async ({
  browser,
}) => {
  const page = await signUp(browser, "Tal");
  // A stand-in for a tall popup hanging below the page, so the window scrolls further than the layout.
  await page
    .locator("main")
    .first()
    .evaluate((m) => {
      m.style.position = "relative";
      const d = document.createElement("div");
      d.style.cssText = "position:absolute;left:0;bottom:-1200px;width:10px;height:1200px";
      m.appendChild(d);
    });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const rail = page.locator("aside");
  await expect.poll(async () => (await rail.boundingBox())!.y).toBe(0);
  expect((await rail.boundingBox())!.height).toBe(900);
});

test("folded sidebar: A− over A+, a light/dark button, and everything on one centre line", async ({
  browser,
}) => {
  const page = await signUp(browser, "Uma");
  const rail = page.locator("aside");
  // Unfolded, nothing changes: Light / Dark / System and A− A A+.
  await expect(rail.getByRole("radio", { name: "System" })).toBeVisible();
  await expect(rail.getByRole("button", { name: "Normal text size" })).toBeVisible();
  await expect(rail.getByRole("button", { name: /Switch to (dark|light) mode/ })).toBeHidden();

  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect.poll(async () => (await rail.boundingBox())!.width).toBeLessThan(120);

  const smaller = rail.getByRole("button", { name: "Smaller text" });
  const larger = rail.getByRole("button", { name: "Larger text" });
  await expect(rail.getByRole("button", { name: "Normal text size" })).toBeHidden();
  expect((await smaller.boundingBox())!.y).toBeLessThan((await larger.boundingBox())!.y);

  // One button flips light and dark in place of the three-way choice.
  await expect(rail.getByRole("radio", { name: "System" })).toBeHidden();
  const html = page.locator("html");
  const before = await html.getAttribute("data-theme");
  const after = before === "dark" ? "light" : "dark";
  await rail.getByRole("button", { name: `Switch to ${after} mode` }).click();
  await expect(html).toHaveAttribute("data-theme", after);
  await expect(rail.getByRole("button", { name: `Switch to ${before} mode` })).toBeVisible();

  // Logo, text size, theme, avatar and the expand arrow share a centre line.
  const line = await centreX(
    rail
      .getByRole("link", { name: /OneJoy/ })
      .locator("svg")
      .first(),
  );
  for (const l of [
    smaller,
    larger,
    rail.getByRole("button", { name: `Switch to ${before} mode` }),
    rail.locator('a[href="/profile"]').last().locator("> *").first(),
    rail.getByRole("button", { name: "Expand sidebar" }).locator("svg"),
  ]) {
    expect(Math.abs((await centreX(l)) - line)).toBeLessThanOrEqual(2);
  }

  // The sidebar keeps one size whatever the text size; only the page grows.
  const box = async (l: Locator) => (await l.boundingBox())!;
  const avatar = rail.locator('a[href="/profile"]').last().locator("> *").first();
  const foldedAt100 = { rail: await box(rail), avatar: await box(avatar), larger: await box(larger) };
  for (let i = 0; i < 3; i++) await larger.click();
  await expect(html).toHaveAttribute("data-text", "150");
  await expect.poll(async () => Math.round((await box(rail)).width)).toBe(Math.round(foldedAt100.rail.width));
  expect(Math.round((await box(rail)).height)).toBe(900);
  expect(Math.round((await box(avatar)).width)).toBe(Math.round(foldedAt100.avatar.width));
  expect(Math.round((await box(larger)).height)).toBe(Math.round(foldedAt100.larger.height));
  // The page beside it does grow, and starts right after the sidebar.
  expect(await html.evaluate((el) => getComputedStyle(el).fontSize)).toBe("24px");
  const mainLeft = (await box(page.locator("main").first())).x;
  expect(Math.abs(mainLeft - foldedAt100.rail.width)).toBeLessThanOrEqual(1);

  // Unfolded at 150% it's the usual 240px too. (Keyboard, because in dev the Next.js badge sits on
  // the bottom-left corner over this button; real visitors never see that badge.)
  await page.getByRole("button", { name: "Expand sidebar" }).press("Enter");
  await expect.poll(async () => Math.round((await box(rail)).width)).toBe(240);
  expect(Math.abs((await box(page.locator("main").first())).x - 240)).toBeLessThanOrEqual(1);
});
