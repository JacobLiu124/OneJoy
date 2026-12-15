import { type Browser, expect, type Page, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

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

test("daily loop: Log Read, name what you read, it fills the heading and Your Bible, undo", async ({
  browser,
}) => {
  const page = await signUp(browser, "Ada");
  // The boxes for this week that are filled in, e.g. "Tuesday: read".
  const readDays = page.getByRole("region", { name: "Your week" }).getByText(/day: read$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Today");
  await expect(readDays).toHaveCount(0);

  await page.getByRole("button", { name: "Log Read" }).click();
  await expect(page.getByRole("status").getByText("Read today")).toBeVisible();
  await expect(readDays).toHaveCount(1);
  await expect(page.getByRole("button", { name: /Undo Today.s Read/ })).toBeVisible();

  // Logging opens the box straight away, with "What you read" ready.
  const reading = page.getByLabel("What you read");
  await expect(reading).toBeFocused();
  await reading.fill("John 3");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved: you read John 3.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("John 3");

  // It's ticked on Your Bible.
  await page.goto("/bible");
  await expect(page.getByRole("button", { name: /^John, in progress, 1 of 21 chapters read/ })).toBeVisible();

  // Undo marks today unread; the heading goes back to the suggested next chapter.
  await page.goto("/today");
  await page.getByRole("button", { name: /Undo Today.s Read/ }).click();
  await expect(page.getByRole("button", { name: "Log Read" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("John 4");
  await expect(readDays).toHaveCount(0);
});

test("reflection: opens any time, shares to the Global thread once a day, and logs you in", async ({
  browser,
}) => {
  const page = await signUp(browser, "Rhea");
  const toggle = page.getByRole("button", { name: "Write a reflection" });
  await toggle.click();
  await expect(page.getByLabel("Your reflection (optional)")).toBeVisible();
  await page.getByRole("button", { name: "Close reflection" }).click();
  await expect(page.getByLabel("Your reflection (optional)")).toBeHidden();

  await toggle.click();
  await page.getByLabel("What you read").fill("Psalm 23");
  const reflection = `Read a psalm ${run}`;
  await page.getByLabel("Your reflection (optional)").fill(reflection);
  await page.getByRole("button", { name: "Save and share" }).click();
  await expect(page.getByText("Saved and shared to the Global thread.")).toBeVisible();
  await expect(page.locator("article", { hasText: reflection })).toContainText("Psalm 23");
  await expect(page.getByRole("status").getByText("Read today")).toBeVisible();

  // One Global thread post a day: it's greyed out in Share to now.
  await toggle.click();
  await page.getByRole("button", { name: /Choose where to share/ }).click();
  await expect(page.getByRole("checkbox", { name: /Global thread/ })).toBeDisabled();
  await expect(page.getByText("You've shared globally today")).toBeVisible();
});

test("phone: Log Read is full width, within thumb reach above the bottom bar", async ({ browser }) => {
  const page = await signUp(browser, "Tom");
  await page.setViewportSize({ width: 375, height: 812 });
  const button = page.getByRole("button", { name: "Log Read" });
  const nav = page.getByRole("navigation", { name: "Main" }).locator("visible=true").last();
  const b = (await button.boundingBox())!;
  const n = (await nav.boundingBox())!;
  expect(b.width).toBeGreaterThan(375 - 48);
  expect(b.y + b.height).toBeLessThanOrEqual(n.y);
  expect(b.y + b.height).toBeGreaterThan(812 / 2);

  // While the reflection box is open, Log Read goes back into the page so it never covers the form.
  await page.getByRole("button", { name: "Write a reflection" }).click();
  const form = page.getByRole("form", { name: "What stood out to you?" });
  await expect(form).toBeVisible();
  const f = (await form.boundingBox())!;
  const b2 = (await button.boundingBox())!;
  expect(b2.y + b2.height).toBeLessThanOrEqual(f.y);
});

test("Global thread history: a past day shows its 30 most-prayed posts, removed ones left out", async ({
  browser,
}) => {
  // Past days can't be posted to from the app, so this sets one up directly in the local test
  // database with its admin key (CI exports it; locally: `npx supabase status`).
  const key = process.env.SUPABASE_SECRET_KEY;
  test.skip(!key, "Set SUPABASE_SECRET_KEY to the local Supabase stack's secret key to run this test.");
  const page = await signUp(browser, "Hal");
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321", key!);
  const me = (await db.from("profiles").select("id").eq("username", `hal_${run}`).single()).data!.id;
  const day = "2026-01-05";
  // Start the day empty, so earlier runs against the same local database don't compete.
  await db.from("posts").delete().eq("reading_date", day).is("group_id", null);
  const posts = Array.from({ length: 32 }, (_, i) => ({
    kind: "reading",
    author_id: me,
    group_id: null,
    reading_date: day,
    reference: "John 1",
    body: i === 0 ? `Most prayed ${run}` : i === 1 ? `Removed ${run}` : `Post ${i} ${run}`,
    created_at: new Date(Date.UTC(2026, 0, 5, 1, i)).toISOString(),
    removed_at: i === 1 ? new Date().toISOString() : null,
  }));
  const ids = (await db.from("posts").insert(posts).select("id, body")).data!;
  const top = ids.find((p) => p.body === `Most prayed ${run}`)!.id;
  await db.from("reactions").insert({ post_id: top, user_id: me });

  await page.goto(`/global/${day}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Global thread");
  await expect(page.getByText(/Top 30 by prayers/)).toBeVisible();
  const articles = page.getByRole("main").locator("article");
  await expect(articles).toHaveCount(30);
  await expect(articles.first()).toContainText(`Most prayed ${run}`);
  await expect(page.getByText(`Removed ${run}`)).toHaveCount(0);
  // Newest first after the most prayed, so the earliest unprayed post is the 31st and left out.
  await expect(page.getByText(`Post 2 ${run}`, { exact: true })).toHaveCount(0);
});

test("sign-up: password meter goes red, yellow, green", async ({ page }) => {
  await page.goto("/sign-up");
  const password = page.getByLabel("Password");
  const meter = page.locator("#password-strength");
  await expect(meter).toHaveText("At least 8 characters, including a symbol.");

  await password.fill("abc12");
  await expect(meter).toContainText("Too short");
  await password.fill("abc12345xyz");
  await expect(meter).toContainText("Add a symbol");
  await password.fill("sunrise-day");
  await expect(meter).toContainText("Okay");
  await password.fill("abc12345xyz!Q");
  await expect(meter).toContainText("Strong");
});

test("weekly goal: settings keeps showing the goal you saved", async ({ browser }) => {
  const page = await signUp(browser, "Gil");
  await page.goto("/settings");
  const goal = page.getByLabel("Weekly goal");
  await expect(goal).toHaveValue("3");

  await goal.selectOption("5");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await expect(goal).toHaveValue("5");

  // Go to Today (which uses the new goal) and come back through the nav.
  // Next keeps visited pages mounted but hidden, so wait for each navigation and check the visible field.
  await page.getByRole("link", { name: "Today" }).first().click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole("region", { name: "Your week" })).toBeVisible();
  await page.getByRole("link", { name: "Settings" }).first().click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByLabel("Weekly goal").locator("visible=true")).toHaveValue("5");

  // And after a full reload.
  await page.reload();
  await expect(page.getByLabel("Weekly goal")).toHaveValue("5");
});

test("account deleted on another device: the stale session signs out instead of looping", async ({
  browser,
}) => {
  const phone = await signUp(browser, "Del");
  const laptop = await (
    await browser.newContext({ storageState: await phone.context().storageState() })
  ).newPage();

  await phone.goto("/settings");
  await phone.getByLabel(/Type .* to confirm/).fill(`del_${run}`);
  await phone.getByRole("button", { name: "Delete my account" }).click();
  await expect(phone).toHaveURL(/\/$/);

  await laptop.goto("/today");
  await expect(laptop).toHaveURL(/\/sign-in/);
  await expect(laptop.getByRole("heading", { name: "Welcome back" })).toBeVisible();
});

test("private group: hidden from outsiders until they use an invite", async ({ browser }) => {
  const owner = await signUp(browser, "Owen");
  await owner.goto("/groups/new");
  await owner.getByLabel("Name").fill(`E2E Group ${run}`);
  await owner.getByLabel(/Private/).check();
  await owner.getByRole("button", { name: "Create group" }).click();
  await expect(owner.getByRole("heading", { name: `E2E Group ${run}` })).toBeVisible();
  const groupUrl = owner.url();

  const secret = `Members-only post ${run}`;
  await owner.getByPlaceholder(/Share a prayer request/).fill(secret);
  await owner.getByRole("button", { name: "Post", exact: true }).click();
  await expect(owner.locator("article", { hasText: secret })).toBeVisible();

  await owner.goto(`${groupUrl}/settings`);
  await owner.getByRole("button", { name: "Create invite link" }).click();
  const invite = await owner.locator("code").first().textContent();
  expect(invite).toContain("/invite/");

  const friend = await signUp(browser, "Fern");
  await friend.goto(groupUrl);
  await expect(friend.getByText(secret)).toHaveCount(0);
  await expect(friend.getByRole("heading", { name: "This page isn't here" })).toBeVisible();

  await friend.goto(invite!);
  await friend.getByRole("button", { name: "Join group" }).click();
  await expect(friend.locator("article", { hasText: secret })).toBeVisible();
});

test("Your Bible: mark chapters; Profile shows them read-only; edit bio, username and denomination", async ({
  browser,
}) => {
  const page = await signUp(browser, "Pia");
  await page.getByRole("link", { name: "Your Bible" }).first().click();
  await expect(page.getByRole("heading", { name: "Your Bible", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Old Testament" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "New Testament" })).toBeVisible();

  // Mark Jude (one chapter) read: it becomes done.
  await page.getByRole("button", { name: /^Jude, unstarted/ }).click();
  await page.getByRole("button", { name: "1", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Jude, done/ })).toBeVisible();
  // A finished book offers James 1:22-25 as encouragement to read it again.
  await expect(page.getByText(/You've read all of Jude\./)).toBeVisible();
  await expect(page.getByText("James 1:22–25 · WEB")).toBeVisible();
  await page.reload();
  await expect(page.getByText("of 1,189 chapters read · <1% · 1 of 66 books done")).toBeVisible();

  // Profile shows the stats but can't mark chapters.
  await page.getByRole("link", { name: "Profile" }).first().click();
  const stats = page.getByRole("region", { name: "Your stats" });
  await expect(stats.getByText("1 of 1,189")).toBeVisible();
  await expect(stats.getByRole("group", { name: /^New Testament: 1 of 27 books done/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Jude,/ })).toHaveCount(0);

  // Read again starts the book over.
  await stats.getByRole("link", { name: "Open Your Bible" }).click();
  await page.getByRole("button", { name: /^Jude, done/ }).click();
  await page.getByRole("button", { name: "Read again" }).click();
  await expect(page.getByRole("button", { name: /^Jude, unstarted/ })).toBeVisible();

  await page.getByRole("link", { name: "Profile" }).first().click();
  await page.getByRole("link", { name: "Edit Profile" }).click();
  await page.getByLabel("Bio").fill(`Reading the Gospels with friends ${run}`);
  await page.getByLabel("Username").fill(`pia2_${run}`);
  await page.getByLabel("Denomination (optional)").selectOption("other_protestant");
  await page.getByLabel("Which one?").selectOption("__not_listed__");
  await page.getByLabel("Your denomination's name").fill(`Test Fellowship ${run}`);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText(/has been sent to a moderator/)).toBeVisible();

  // A second username change within 30 days is locked.
  await page.reload();
  await expect(page.getByText(/You can change it again on/)).toBeVisible();

  await page.goto("/profile");
  await expect(
    page.getByText(`Reading the Gospels with friends ${run}`).locator("visible=true"),
  ).toBeVisible();
  await expect(page.getByRole("main").getByText(`@pia2_${run}`).locator("visible=true")).toBeVisible();
  await expect(page.getByText(/is waiting for moderator review/).locator("visible=true")).toBeVisible();
});
