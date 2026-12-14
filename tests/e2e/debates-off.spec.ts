import { expect, test } from "@playwright/test";
import { db, idOf, key, NEEDS_KEY, signUp } from "./debate-helpers";

// The switch is on for every other test, so this runs on its own at the end (see playwright.config.ts).
test.skip(!key, NEEDS_KEY);
const turn = (is_on: boolean) => db().from("app_switches").update({ is_on }).eq("name", "debates");
test.beforeAll(async () => void (await turn(false)));
test.afterAll(async () => void (await turn(true)));

test("with debates off, nothing about the app has changed", async ({ browser }) => {
  const page = await signUp(browser, "Off");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Today");
  await expect(page.locator("aside").getByRole("navigation").getByRole("link")).toHaveCount(5);
  await expect(page.getByRole("link", { name: "Debates" })).toHaveCount(0);
  await expect(page.getByText("Inbox")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Inbox/ })).toHaveCount(0);

  await page.setViewportSize({ width: 375, height: 812 });
  const bar = page.getByRole("navigation", { name: "Main" }).locator("visible=true").last();
  await expect(bar.getByRole("link")).toHaveText(["Today", "Bible", "Groups", "Profile", "Settings"]);

  for (const path of ["/debates", "/debates/new", "/debates/00000000-0000-4000-8000-000000000000"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "This page isn't here" })).toBeVisible();
  }

  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Reading" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Emails" })).toHaveCount(0);

  // Information still arrives as a banner.
  await db()
    .from("notices")
    .insert({ user_id: await idOf("Off"), kind: "info", message: "Your denomination was approved." });
  await page.goto("/today");
  await expect(page.getByRole("status").getByText("Your denomination was approved.")).toBeVisible();
});
