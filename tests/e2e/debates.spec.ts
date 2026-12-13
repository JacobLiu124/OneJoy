import { expect, type Page, test } from "@playwright/test";
import { addPerson, db, expectNoSideScroll, key, NEEDS_KEY, run, signUp } from "./debate-helpers";

test.describe.configure({ mode: "serial" });
test.skip(!key, NEEDS_KEY);

// Two signed-in people play every debate here. Ivy starts them.
let ivy: Page;
let jon: Page;

test.beforeAll(async ({ browser }) => {
  ivy = await signUp(browser, "Ivy");
  jon = await signUp(browser, "Jon");
  await addPerson("Wren");
});

const statement = `Psalm ${run} was written by David.`;

test("start a debate, calling someone out to captain the other side", async () => {
  await ivy.goto("/today");
  await ivy.getByRole("link", { name: "Debates" }).first().click();
  await ivy.getByRole("link", { name: "Start a debate" }).click();
  await expect(ivy.getByRole("heading", { name: "Start a debate" })).toBeVisible();

  // A refused form keeps what was typed.
  await ivy.getByLabel("What's the statement?").fill(statement);
  await ivy.getByLabel("Background (optional)").fill("word ".repeat(151));
  await expect(ivy.getByText("151 of 150 words")).toBeVisible();
  await ivy.getByRole("button", { name: "Post debate" }).click();
  await expect(ivy.getByText("Keep the background to 150 words.")).toBeVisible();
  await expect(ivy.getByLabel("What's the statement?")).toHaveValue(statement);

  await ivy.getByLabel("Background (optional)").fill("The title says so, but who added the titles?");
  await ivy.getByRole("radio", { name: "3", exact: true }).check();
  await ivy.getByLabel("Call someone out to captain the other side (optional)").fill(`@jon_${run}`);
  await ivy.getByLabel("Invite your own teammates (optional)").fill("nobody_by_this_name");
  await ivy.getByRole("button", { name: "Post debate" }).click();

  await expect(ivy).toHaveURL(/\/debates\/[0-9a-f-]{36}/);
  await expect(ivy.getByRole("heading", { level: 1 })).toHaveText(statement);
  // The debate stands, and they're told who couldn't be asked.
  await expect(ivy.getByText(/couldn't invite @nobody_by_this_name/)).toBeVisible();

  await jon.goto("/debates");
  const card = jon.locator("article", { hasText: statement });
  await expect(card).toContainText("Ivy called out Jon to captain the negative");
  await expect(card).toContainText("2 seats open");
  await expect(card).toContainText("3 seats open");
});

test("similar debates are listed while typing, and don't stop you", async () => {
  await jon.goto("/debates/new");
  await jon.getByLabel("What's the statement?").fill(`Psalm ${run} was written by King David`);
  const like = jon.getByRole("region", { name: "Debates like this one" });
  await expect(like.getByRole("link", { name: statement })).toBeVisible();
  await expect(jon.getByRole("button", { name: "Post debate" })).toBeEnabled();
});

test("only invited people: the debate can be hidden, and hidden ones aren't listed", async () => {
  await jon.goto("/debates/new");
  const hidden = `Hidden ${run}: Sunday is the Sabbath.`;
  await jon.getByLabel("What's the statement?").fill(hidden);
  await jon.getByRole("radio", { name: "Invited people" }).check();
  await jon.getByRole("radio", { name: "Only people in it" }).check();
  await jon.getByRole("button", { name: "Post debate" }).click();
  await expect(jon.getByRole("heading", { level: 1 })).toHaveText(hidden);
  const url = jon.url();

  await jon.goto("/debates?tab=mine");
  await expect(jon.getByRole("link", { name: hidden })).toBeVisible();
  for (const path of ["/debates", "/debates?tab=running", "/debates?tab=mine"]) {
    await ivy.goto(path);
    await expect(ivy.getByRole("heading", { name: "Debates", level: 1 })).toBeVisible();
    await expect(ivy.getByText(hidden)).toHaveCount(0);
  }
  await ivy.goto(url);
  await expect(ivy.getByRole("heading", { name: "This page isn't here" })).toBeVisible();
  await db().from("debates").delete().eq("statement", hidden);
});

test("on a phone, Debates takes Settings' place and Settings is on Profile", async () => {
  await jon.setViewportSize({ width: 375, height: 812 });
  await jon.goto("/debates");
  const bar = jon.getByRole("navigation", { name: "Main" }).locator("visible=true").last();
  await expect(bar.getByRole("link")).toHaveText([/^Today/, "Bible", "Groups", "Debates", "Profile"]);
  await expect(bar.getByRole("link", { name: "Debates" })).toHaveAttribute("aria-current", "page");
  await jon.goto("/profile");
  await jon.getByRole("main").getByRole("link", { name: "Settings" }).click();
  await expect(jon).toHaveURL(/\/settings$/);
  await expect(bar.getByRole("link", { name: "Profile" })).toHaveAttribute("aria-current", "page");

  for (const width of [320, 375, 768]) {
    await jon.setViewportSize({ width, height: 800 });
    for (const path of ["/debates", "/debates/new", "/profile"]) {
      await jon.goto(path);
      await expect(jon.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoSideScroll(jon);
    }
  }
  await jon.setViewportSize({ width: 1280, height: 900 });
  await jon.goto("/debates");
  const rail = jon.locator("aside").getByRole("navigation", { name: "Main" });
  await expect(rail.getByRole("link")).toHaveCount(6);
});
