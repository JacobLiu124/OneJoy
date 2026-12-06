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

test("reading comfort: collapse the sidebar and enlarge text, and both stay after a reload", async ({
  browser,
}) => {
  const page = await signUp(browser, "Iva");
  await page.setViewportSize({ width: 1440, height: 900 });
  const rail = page.locator("aside");
  expect((await rail.boundingBox())!.width).toBeGreaterThan(200);

  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect.poll(async () => (await rail.boundingBox())!.width).toBeLessThan(120);
  // The thumb-index codes stay, and each link keeps its name.
  await expect(rail.getByRole("link", { name: "Your Bible" })).toBeVisible();

  await page.getByRole("button", { name: "Larger text" }).click();
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-text", "115");
  expect(await html.evaluate((el) => getComputedStyle(el).fontSize)).toBe("18.4px");

  await page.reload();
  await expect(html).toHaveAttribute("data-text", "115");
  await expect(html).toHaveAttribute("data-rail", "collapsed");
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();

  await page.goto("/settings");
  await expect(
    page.getByRole("radiogroup", { name: "Text size" }).getByRole("radio", { name: "115%" }),
  ).toHaveAttribute("aria-checked", "true");
  await page.getByRole("radiogroup", { name: "Text size" }).getByRole("radio", { name: "100%" }).click();
  await expect(html).not.toHaveAttribute("data-text", /./);
});

// Content that spills out of its own box: a stat card, a toggle, a bottom-bar label.
async function spills(page: Page, skipSidebar: boolean): Promise<string[]> {
  return page.evaluate((skipSidebar) => {
    const out: string[] = [];
    for (const el of document.body.querySelectorAll<HTMLElement>("*")) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (style.overflowX !== "visible" || el.clientWidth === 0) continue;
      if (el.closest(skipSidebar ? "aside, [inert]" : "[inert]")) continue; // hidden on phones; a closed box
      if (el.scrollWidth > el.clientWidth + 1) {
        out.push(`${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 40)}"`);
      }
    }
    return out;
  }, skipSidebar);
}

for (const [device, width, height] of [
  ["phone", 375, 812],
  ["desktop", 1440, 900],
] as const) {
  for (const size of ["100", "115", "130", "150"]) {
    test(`${device} at ${size}% text: nothing spills out of its box`, async ({ browser }) => {
      const page = await signUp(browser, `${device.slice(0, 2)}${size}`);
      await page.setViewportSize({ width, height });
      await page.evaluate((s) => localStorage.setItem("text-size", s), size);
      for (const path of ["/today", "/bible", "/profile", "/groups", "/settings"]) {
        await page.goto(path);
        // Wait for the real page, not its loading placeholders.
        await expect(page.getByRole("main").getByRole("heading").first()).toBeVisible();
        await expect(page.locator(".animate-pulse")).toHaveCount(0);
        expect(await spills(page, device === "phone"), path).toEqual([]);
      }
    });
  }
}
