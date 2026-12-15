import { type Browser, expect, type Page, test } from "@playwright/test";
import { db, key, NEEDS_KEY } from "./debate-helpers";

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

test("the week on Today is just the seven boxes and the current streak, on one line", async ({ browser }) => {
  const page = await signUp(browser, "Wk");
  // Before the first read, the heading goes straight to the buttons: no instructions between them.
  await expect(page.getByRole("button", { name: "Log Read" })).toBeVisible();
  await expect(page.getByText(/then log it|Counts for anything/)).toHaveCount(0);
  const week = page.getByRole("region", { name: "Your week" });
  await expect(week.getByRole("listitem")).toHaveCount(7);
  await expect(week.getByText("Current streak: 0 weeks")).toBeAttached();
  await expect(week).not.toContainText(/best streak|goal|missed\./i);

  for (const size of ["100", "150"]) {
    await page.evaluate((s) => localStorage.setItem("text-size", s), size);
    for (const width of [320, 375, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.reload();
      const at = `${width}px at ${size}%`;
      const boxes = week.getByRole("listitem").locator("span:first-child");
      await expect(boxes, at).toHaveCount(7);
      const first = (await boxes.first().boundingBox())!;
      const last = (await boxes.last().boundingBox())!;
      const streak = (await week.getByTestId("streak").boundingBox())!;
      const card = (await week.boundingBox())!;
      const middle = (b: { y: number; height: number }) => b.y + b.height / 2;
      expect(Math.abs(middle(first) - middle(last)), at).toBeLessThan(1);
      expect(Math.abs(middle(streak) - middle(last)), at).toBeLessThan(2);
      expect(streak.x, at).toBeGreaterThan(last.x + last.width);
      expect(streak.x + streak.width, at).toBeLessThan(card.x + card.width);
      expect(first.width, at).toBeGreaterThanOrEqual(14);
    }
  }
});

test("the top menu stays on one line on tablets, for site admins and the demo", async ({ browser }) => {
  test.skip(!key, NEEDS_KEY);
  const page = await signUp(browser, "Tab");
  const become = (set: { is_site_admin: boolean; is_demo: boolean }) =>
    db().from("profiles").update(set).eq("username", `tab_${run}`);
  const header = page.getByRole("banner");
  const links = header.getByRole("navigation", { name: "Main" }).getByRole("link");
  const cases = [
    [{ is_site_admin: true, is_demo: false }, header.getByRole("link", { name: "Moderation" })],
    [{ is_site_admin: false, is_demo: true }, header.getByText("Demo, read-only")],
  ] as const;
  for (const [who, extra] of cases) {
    await become(who);
    for (const width of [640, 768, 820, 1023]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.reload();
      await expect(extra).toBeVisible();
      await expect(links).toHaveCount(5);
      const tops = await links.evaluateAll((all) =>
        all.map((a) => Math.round(a.getBoundingClientRect().top)),
      );
      expect(new Set(tops).size, `${width}px, ${JSON.stringify(who)}`).toBe(1);
      expect((await extra.boundingBox())!.height, `${width}px`).toBeLessThan(32);
      // Room for the widest Today badge, "99+" (about 32px, plus its 6px gap), with 10px to spare,
      // whether or not one shows now: a site admin's badge counts open reports. Fonts draw a little
      // wider on Linux, where CI runs, so this leaves about 20px more here than CI will see.
      const last = (await links.last().boundingBox())!;
      // The badge is the span holding the hidden ", N waiting"; 6 is the gap before it.
      const badgeWidth = await links.first().evaluate((a) => {
        const words = [...a.querySelectorAll("span")].filter((s) => s.textContent?.includes("waiting")).pop();
        return words?.parentElement ? words.parentElement.getBoundingClientRect().width + 6 : 0;
      });
      const room = (await extra.boundingBox())!.x - (last.x + last.width) + badgeWidth;
      expect(room, `${width}px, ${JSON.stringify(who)}: room left without a badge`).toBeGreaterThanOrEqual(
        48,
      );
    }
  }
});

test("New group stays on one line", async ({ browser }) => {
  const page = await signUp(browser, "Grp");
  await page.goto("/groups");
  const button = page.getByRole("link", { name: "New group" });
  for (const size of ["100", "150"]) {
    await page.evaluate((s) => localStorage.setItem("text-size", s), size);
    for (const width of [320, 375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.reload();
      const lines = await button.evaluate((a) => {
        const text = document.createRange();
        text.selectNodeContents(a);
        return text.getClientRects().length;
      });
      expect(lines, `${width}px at ${size}%`).toBe(1);
      const box = (await button.boundingBox())!;
      expect(box.x + box.width, `${width}px at ${size}%`).toBeLessThanOrEqual(width);
    }
  }
});

// Content that spills out of its own box: a stat card, a toggle, a bottom-bar label.
async function spills(page: Page, skipSidebar: boolean): Promise<string[]> {
  return page.evaluate((skipSidebar) => {
    // Text kept for screen readers only (the sr-only pattern: a 1px box that clips what's inside).
    const hiddenText = (from: Element | null, stop: Element) => {
      for (let p = from; p && p !== stop.parentElement; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (cs.clip !== "auto" || (p.clientWidth <= 1 && cs.overflow === "hidden")) return true;
      }
      return false;
    };
    const out: string[] = [];
    for (const el of document.body.querySelectorAll<HTMLElement>("*")) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (style.overflowX !== "visible" || el.clientWidth === 0) continue;
      if (el.closest(skipSidebar ? "aside, [inert]" : "[inert]")) continue; // hidden on phones; a closed box
      if (el.scrollWidth > el.clientWidth + 1) {
        out.push(`${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 40)}"`);
      }
      // A button's label must fit inside its padding, not just inside its outer edge: fonts render a
      // little wider on some systems (CI's Linux Chromium), and that's where it then spills.
      if (el.matches("button, a, [role=radio]")) {
        // Only the text people see: skip screen-reader-only labels.
        let left = Infinity;
        let right = -Infinity;
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          if (!n.textContent?.trim() || hiddenText(n.parentElement, el)) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          const r = range.getBoundingClientRect();
          left = Math.min(left, r.left);
          right = Math.max(right, r.right);
        }
        const inner = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        if (right > left && right - left > inner + 1) {
          out.push(`${el.tagName.toLowerCase()} label "${(el.textContent ?? "").trim().slice(0, 40)}"`);
        }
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
