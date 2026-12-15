import { type Browser, expect, type Page, test } from "@playwright/test";
import {
  addPerson,
  db,
  expectNoSideScroll,
  hoursFromNow,
  idOf,
  key,
  NEEDS_KEY,
  putDebate,
  run,
} from "./debate-helpers";

test.describe.configure({ mode: "serial" });
test.skip(!key, NEEDS_KEY);

// Hana captains, Sol causes trouble, Mia is their teammate, and Ada is a site admin.
let hana: Page;
let sol: Page;
let mia: Page;
let ada: Page;

async function signIn(browser: Browser, name: string): Promise<Page> {
  await addPerson(name);
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(`${name.toLowerCase()}_${run}@e2e.local`);
  await page.getByLabel("Password").fill("e2e-password-123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/today$/);
  page.on("dialog", (d) => void d.accept());
  return page;
}

test.beforeAll(async ({ browser }) => {
  hana = await signIn(browser, "Hana");
  sol = await signIn(browser, "Sol");
  mia = await signIn(browser, "Mia");
  ada = await signIn(browser, "Ada");
  await addPerson("Rex");
  await db()
    .from("profiles")
    .update({ is_site_admin: true })
    .eq("id", await idOf("Ada"));
});
test.afterAll(async () => {
  await db()
    .from("profiles")
    .update({ is_site_admin: false })
    .eq("id", await idOf("Ada"));
});

const running = { phase: "running", turn_no: 1, starts_at: hoursFromNow(-1), deadline: hoursFromNow(11) };
async function putPoint(debate_id: string, turn_no: number, author: string, body: string) {
  const { data, error } = await db()
    .from("debate_points")
    .insert({
      debate_id,
      turn_no,
      side: turn_no % 2 ? "affirmative" : "negative",
      author_id: await idOf(author),
      body,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}
/** Opens a "…" menu and picks something from it. */
async function pick(page: Page, menu: string, item: string) {
  await page.getByLabel(menu, { exact: true }).click();
  await page.getByRole("button", { name: item, exact: true }).click();
}
async function report(page: Page, reason = "harassment", note?: string) {
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Reason").selectOption(reason);
  if (note) await dialog.getByRole("textbox").fill(note);
  await dialog.getByRole("button", { name: "Send report" }).click();
}
async function openInbox(page: Page) {
  await page.goto("/today");
  const inbox = page.getByRole("dialog", { name: "Inbox" });
  // Again if the page wasn't ready for the first click.
  await expect(async () => {
    if (!(await inbox.isVisible())) await page.getByRole("button", { name: /^Inbox/ }).click();
    await expect(inbox).toBeVisible({ timeout: 1000 });
  }).toPass();
  return inbox;
}
async function updates(page: Page) {
  const inbox = await openInbox(page);
  await inbox.getByRole("tab", { name: /^Updates/ }).click();
  return inbox;
}
const card = (page: Page, text: string) => page.getByRole("main").locator("article", { hasText: text });

test("a reader reports a point from its menu, once", async () => {
  const id = await putDebate(`Reported ${run}`, ["Hana"], ["Rex"], { ...running, turn_no: 2 });
  await putPoint(id, 1, "Hana", "A point someone dislikes.");
  await mia.goto(`/debates/${id}`);
  await pick(mia, "More about Hana's point", "Report this point");
  await report(mia);
  await expect(mia.getByRole("dialog", { name: "Thanks for reporting" })).toBeVisible();
  await mia.getByRole("button", { name: "Close" }).click();
  await pick(mia, "More about Hana's point", "Report this point");
  await report(mia);
  await expect(mia.getByText("You've already reported that. A moderator will take a look.")).toBeVisible();
  await mia.getByRole("button", { name: "Close" }).click();

  // Only someone who's in it reports a person, and nobody reports themselves.
  await expect(mia.getByLabel("More about Rex")).toHaveCount(0);
  await hana.goto(`/debates/${id}`);
  await expect(hana.getByLabel("More about Rex")).toBeVisible();
  await expect(hana.getByLabel("More about Hana", { exact: true })).toHaveCount(0);
  await expect(hana.getByLabel("More about Hana's point")).toHaveCount(0);
});

const trio = `Trio ${run}`;
test("a team of three votes: the person it's about hears nothing until it passes", async () => {
  const id = await putDebate(trio, ["Hana", "Sol", "Mia"], ["Rex"], { ...running, team_size: 3 });
  await hana.goto(`/debates/${id}`);
  await pick(hana, "More about Sol", "Remove Sol from your team");
  await hana.getByRole("dialog").getByRole("textbox").fill("Keeps writing nonsense");
  await hana.getByRole("dialog").getByRole("button", { name: "Start a vote" }).click();
  await expect(hana.getByText("1 of 2 have said yes.")).toBeVisible();

  // Sol is in the middle of writing.
  await sol.goto(`/debates/${id}`);
  const box = sol.getByRole("textbox", { name: "Your team's answer" });
  await expect(box).toBeVisible();
  await expect(sol.getByText("Keeps writing nonsense")).toHaveCount(0);
  await expect(sol.getByText(/remove Sol/i)).toHaveCount(0);

  const inbox = await openInbox(mia);
  await expect(inbox.getByText(/Your captain wants to remove Sol from your team/)).toBeVisible();
  await expect(inbox.getByText("Keeps writing nonsense")).toBeVisible();
  await inbox.getByRole("button", { name: "Yes, remove Sol" }).click();
  await expect(inbox.getByRole("button", { name: "Yes, remove Sol" })).toHaveCount(0);

  await box.fill("My last words here");
  await expect(sol.getByRole("alert").filter({ hasText: /.+/ }).first()).toBeVisible({ timeout: 10_000 });
  await expect(box).toHaveValue("My last words here");

  await sol.goto(`/debates/${id}`);
  await expect(sol.getByText("Your team removed you from this debate.")).toBeVisible();
  const told = await updates(sol);
  await expect(told.getByText(`Your team voted to remove you from ${trio}`)).toBeVisible();
  await expect(told.getByText("Reason: Keeps writing nonsense")).toBeVisible();
  await expect(
    (await updates(mia)).getByText(`Sol was removed from your team in ${trio}`).first(),
  ).toBeVisible();
});

const pair = `Pair ${run}`;
test("with nobody else to ask, the captain removes their teammate at once", async () => {
  const id = await putDebate(pair, ["Hana", "Sol"], ["Rex"], running);
  await hana.goto(`/debates/${id}`);
  await pick(hana, "More about Sol", "Remove Sol from your team");
  await expect(hana.getByText(/There's nobody else on your team to ask/)).toBeVisible();
  await hana.getByRole("dialog").getByRole("textbox").fill("Won't work with me");
  await hana.getByRole("dialog").getByRole("button", { name: "Remove Sol" }).click();
  // Their team can still report them, but there's nobody left to remove.
  await expect(hana.getByText("Sol is no longer on this team")).toBeVisible();
  await hana.getByLabel("More about Sol", { exact: true }).click();
  await expect(hana.getByRole("button", { name: "Report Sol" })).toBeVisible();
  await expect(hana.getByRole("button", { name: /Remove Sol/ })).toHaveCount(0);
  await mia.goto(`/debates/${id}`);
  await expect(mia.getByText("Sol is no longer on this team")).toHaveCount(0);
});

test("a site admin reviews both removals", async () => {
  await ada.goto("/moderation");
  await expect(ada.getByRole("heading", { name: /Removed by their team/ })).toBeVisible();
  await card(ada, pair).getByRole("button", { name: "No penalty" }).click();
  await expect(card(ada, pair)).toHaveCount(0);
  await sol.goto("/debates");
  await expect(sol.getByRole("link", { name: "Start a debate" })).toBeVisible();

  await card(ada, trio).getByRole("button", { name: "30 days' probation" }).click();
  await expect(card(ada, trio)).toHaveCount(0);
  await expect(ada.getByRole("heading", { name: "On probation or banned" })).toBeVisible();
});

test("someone on probation is told until when, and only reads", async () => {
  await sol.goto("/debates");
  await expect(sol.getByRole("alert").getByText(/put you on probation from debates until/)).toBeVisible();
  await expect(sol.getByRole("main").getByText(/You're on probation from debates until/)).toBeVisible();
  await expect(sol.getByRole("link", { name: "Start a debate" })).toHaveCount(0);
  await sol.goto("/debates/new");
  await expect(sol).toHaveURL(/\/debates$/);

  const open = await putDebate(`Open ${run}`, ["Hana"], []);
  await sol.goto(`/debates/${open}`);
  await expect(sol.getByRole("main").getByText(/You're on probation from debates until/)).toBeVisible();
  await expect(sol.getByRole("button", { name: /Ask to join/ })).toHaveCount(0);

  await ada.goto("/moderation");
  const lift = ada
    .getByRole("listitem")
    .filter({ hasText: `sol_${run}` })
    .getByRole("button", { name: "Lift" });
  await lift.click();
  await expect(lift).toHaveCount(0);
  await sol.goto("/debates");
  await expect(sol.getByRole("link", { name: "Start a debate" })).toBeVisible();
});

test("two reports about one comment are one card, which clears once it's done", async () => {
  const statement = `Comments ${run}`;
  const id = await putDebate(statement, ["Hana"], ["Rex"], { ...running, turn_no: 2 });
  const point_id = await putPoint(id, 1, "Hana", "Something to talk about.");
  await db()
    .from("debate_comments")
    .insert({ debate_id: id, point_id, author_id: await idOf("Sol"), body: `You fool ${run}` });
  for (const page of [hana, mia]) {
    await page.goto(`/debates/${id}`);
    await page.getByText("1 comment", { exact: true }).click();
    await pick(page, "More about Sol's comment", "Report this comment");
    await report(page);
    await expect(page.getByRole("dialog", { name: "Thanks for reporting" })).toBeVisible();
  }

  await expect(
    (await openInbox(ada)).getByText(`There's a report to look at in “${statement}”`),
  ).toBeVisible();
  await ada.goto("/moderation");
  await expect(card(ada, `You fool ${run}`)).toHaveCount(1);
  await expect(card(ada, `You fool ${run}`)).toContainText("Reported by 2 people");
  await card(ada, `You fool ${run}`).getByRole("button", { name: "Take down" }).click();
  await expect(card(ada, `You fool ${run}`).getByText("Taken down")).toBeVisible();
  await card(ada, `You fool ${run}`).getByRole("button", { name: "Done" }).click();
  await expect(card(ada, `You fool ${run}`)).toHaveCount(0);
  await expect((await openInbox(ada)).getByText(statement)).toHaveCount(0);
  await mia.goto(`/debates/${id}`);
  await expect(mia.getByText("1 comment", { exact: true })).toHaveCount(0);
});

test("a reported comment its writer deleted has nothing left to take down", async () => {
  const id = await putDebate(`Deleted ${run}`, ["Hana"], ["Rex"], { ...running, turn_no: 2 });
  const point_id = await putPoint(id, 1, "Hana", "Something to talk about.");
  const words = `Regretted ${run}`;
  await db()
    .from("debate_comments")
    .insert({ debate_id: id, point_id, author_id: await idOf("Sol"), body: words });
  await mia.goto(`/debates/${id}`);
  await mia.getByText("1 comment", { exact: true }).click();
  await pick(mia, "More about Sol's comment", "Report this comment");
  await report(mia);
  await expect(mia.getByRole("dialog", { name: "Thanks for reporting" })).toBeVisible();
  await sol.goto(`/debates/${id}`);
  await sol.getByText("1 comment", { exact: true }).click();
  await sol.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(sol.getByText(words)).toHaveCount(0);

  await ada.goto("/moderation");
  await expect(card(ada, words).getByText("Already deleted")).toBeVisible();
  await expect(card(ada, words).getByRole("button", { name: /Take down|Delete for good/ })).toHaveCount(0);
  await card(ada, words).getByRole("button", { name: "Done" }).click();
  await expect(card(ada, words)).toHaveCount(0);
});

test("a report about the admin themselves waits for another admin", async () => {
  const statement = `Ada's own ${run}`;
  const id = await putDebate(statement, ["Ada", "Mia"], ["Rex"], { ...running, turn_no: 2 });
  await putPoint(id, 1, "Ada", "Ada wrote this.");
  await mia.goto(`/debates/${id}`);
  await pick(mia, "More about Ada", "Report Ada");
  await report(mia, "other", `She deletes our work ${run}`);
  await expect(mia.getByRole("dialog", { name: "Thanks for reporting" })).toBeVisible();
  await ada.goto("/moderation");
  await expect(ada.getByText("1 report is about you. Another site admin has to look at it.")).toBeVisible();
  await expect(ada.getByText(`She deletes our work ${run}`)).toHaveCount(0);

  // The debate itself is still hers to moderate.
  await ada.goto(`/debates/${id}`);
  await pick(ada, "More about Ada's point", "Go back to this point");
  await expect(ada.getByText("It's your team's turn. Make the first point.")).toBeVisible();
});

test("a group's own moderator sees none of it", async () => {
  const { data: group, error } = await db()
    .from("groups")
    .insert({ name: `Mods ${run}`, slug: `mods-${run}`, visibility: "private", owner_id: await idOf("Mia") })
    .select("id")
    .single();
  if (error) throw error;
  await db()
    .from("group_members")
    .upsert({ group_id: group.id, user_id: await idOf("Mia"), role: "owner" });
  await mia.goto("/moderation");
  await expect(mia.getByRole("heading", { name: /Open reports/ })).toBeVisible();
  await expect(
    mia.getByRole("heading", { name: /Debate reports|Removed by their team|probation/ }),
  ).toHaveCount(0);
});

test("an admin goes back to an earlier point, and both teams are told", async () => {
  const statement = `Back ${run}`;
  const id = await putDebate(statement, ["Hana"], ["Sol"], { ...running, turn_no: 4 });
  await putPoint(id, 1, "Hana", "First point.");
  await putPoint(id, 2, "Sol", "Second point.");
  await putPoint(id, 3, "Hana", "Third point.");
  await ada.goto(`/debates/${id}`);
  await pick(ada, "More about Sol's point", "Go back to this point");
  await expect(ada.getByText("Second point.")).toHaveCount(0);
  await expect(ada.getByText("First point.")).toBeVisible();

  await sol.goto(`/debates/${id}`);
  await expect(sol.getByRole("textbox", { name: "Your team's answer" })).toBeVisible();
  await hana.goto(`/debates/${id}`);
  await expect(hana.getByRole("textbox", { name: "Your team's answer" })).toHaveCount(0);
  for (const page of [hana, sol]) {
    const told = await updates(page);
    await expect(
      told.getByText(`A moderator took ${statement} back to the negative's first point`),
    ).toBeVisible();
  }
  await ada.goto("/moderation");
  const done = ada.getByRole("listitem").filter({ hasText: statement });
  await done.getByText("Show what was removed").click();
  await expect(done.getByText("Third point.")).toBeVisible();
});

test("a taken-down point says so, and the debate can be closed", async () => {
  const id = await putDebate(`Closed early ${run}`, ["Hana"], ["Sol"], { ...running, turn_no: 2 });
  await putPoint(id, 1, "Hana", "Not allowed here.");
  await ada.goto(`/debates/${id}`);
  await pick(ada, "More about Hana's point", "Take down this point");
  await expect(ada.getByText("This point was taken down by a moderator.")).toBeVisible();
  await sol.goto(`/debates/${id}`);
  await expect(sol.getByText("This point was taken down by a moderator.")).toBeVisible();
  await expect(sol.getByText("Not allowed here.")).toHaveCount(0);
  await expect(sol.getByRole("textbox", { name: "Your team's answer" })).toBeVisible();

  await pick(ada, "More about this debate", "Close this debate");
  await expect(ada.getByRole("heading", { name: "The debate did not finish." })).toBeVisible();
  await sol.goto(`/debates/${id}`);
  await expect(sol.getByRole("heading", { name: "The debate did not finish." })).toBeVisible();
});

test("a report from inside lets an admin into a hidden debate, until it's done", async () => {
  const statement = `Secret ${run}`;
  const id = await putDebate(statement, ["Hana"], ["Sol"], { ...running, is_private: true, is_hidden: true });
  await ada.goto(`/debates/${id}`);
  await expect(ada.getByRole("heading", { name: "This page isn't here" })).toBeVisible();
  await hana.goto(`/debates/${id}`);
  await pick(hana, "More about Sol", "Report Sol");
  await report(hana, "harassment", "Threatened me");
  await expect(hana.getByRole("dialog", { name: "Thanks for reporting" })).toBeVisible();

  await ada.goto("/debates?tab=running");
  await expect(ada.getByText(statement)).toHaveCount(0);
  await ada.goto("/moderation");
  await card(ada, statement).getByRole("link", { name: "Open the debate" }).click();
  await expect(ada.getByText("You can read this because someone in it reported it.")).toBeVisible();
  await ada.goto("/moderation");
  await card(ada, statement).getByRole("button", { name: "Nothing wrong" }).click();
  await expect(card(ada, statement)).toHaveCount(0);
  await ada.goto(`/debates/${id}`);
  await expect(ada.getByRole("heading", { name: "This page isn't here" })).toBeVisible();
});

test("everything fits on a small screen with large text", async () => {
  const id = await putDebate(`Fits ${run}`, ["Hana", "Sol", "Ada"], ["Rex"], { ...running, team_size: 3 });
  await db()
    .from("debate_votes")
    .insert({
      debate_id: id,
      side: "affirmative",
      target_id: await idOf("Sol"),
      started_by: await idOf("Hana"),
      reason: "Keeps writing nonsense and won't talk to us about it",
      turn_no: 1,
    });
  await ada.setViewportSize({ width: 320, height: 800 });
  await ada.goto(`/debates/${id}`);
  await expect(ada.getByRole("button", { name: "Yes, remove Sol" })).toBeVisible();
  for (const size of ["100%", "150%"]) {
    await ada.evaluate((s) => (document.documentElement.style.fontSize = s), size);
    for (const menu of ["More about this debate", "More about Sol", "More about Rex"]) {
      const summary = ada.getByLabel(menu, { exact: true });
      await summary.click();
      const list = summary.locator("xpath=../ul");
      const at = (await list.boundingBox())!;
      expect(at.x, `${menu} at ${size}`).toBeGreaterThanOrEqual(0);
      expect(at.x + at.width, `${menu} at ${size}`).toBeLessThanOrEqual(320);
      await expectNoSideScroll(ada);
      await summary.click();
    }
  }
  await ada.goto("/moderation");
  await expectNoSideScroll(ada);
  await ada.setViewportSize({ width: 1280, height: 900 });
});

test("the demo account has no menus", async () => {
  const id = await putDebate(`Demo ${run}`, ["Hana"], ["Rex"], { ...running, turn_no: 2 });
  await putPoint(id, 1, "Hana", "A point.");
  await db()
    .from("profiles")
    .update({ is_demo: true })
    .eq("id", await idOf("Mia"));
  await mia.goto(`/debates/${id}`);
  await expect(mia.getByText("A point.")).toBeVisible();
  await expect(mia.getByLabel(/^More about/)).toHaveCount(0);
  await mia.goto("/settings");
  await expect(mia.getByRole("checkbox", { name: /running out of time in a debate/ })).toBeDisabled();
});
