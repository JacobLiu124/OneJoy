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

test("a deleted account's posts stay up as Former user", async ({ browser }) => {
  const leaver = await signUp(browser, "Lea");
  const reflection = `Staying after I go ${run}`;
  await leaver.getByRole("button", { name: "Write a reflection" }).click();
  await leaver.getByLabel("What you read").fill("Ruth 1");
  await leaver.getByLabel("Your reflection (optional)").fill(reflection);
  await leaver.getByRole("button", { name: "Save and share" }).click();
  await expect(leaver.getByText("Saved and shared to the Global thread.")).toBeVisible();

  // People are told before they delete, while they can still take posts down.
  await leaver.goto("/settings");
  await expect(leaver.getByText(/Your posts and comments stay up as .Former user./)).toBeVisible();
  // Some posts can't be reached in the app, such as those in a private group you've left.
  await expect(
    leaver.getByText(/in a group you've left\? Email .+ before you delete your account/),
  ).toBeVisible();
  await leaver.getByLabel(`Type lea_${run} to confirm`).fill(`lea_${run}`);
  await leaver.getByRole("button", { name: "Delete my account" }).click();
  await expect(leaver).toHaveURL("http://localhost:3000/");

  const reader = await signUp(browser, "Ned");
  const post = reader.locator("article", { hasText: reflection });
  await expect(post.getByText("Former user", { exact: true })).toBeVisible();
  await expect(post).not.toContainText("@");
  await expect(post).not.toContainText("Lea");
  // Initials for "Former user" would be unfortunate, so there's a plain icon.
  await expect(post).not.toContainText("FU");

  await post.getByLabel("More actions").click();
  await expect(post.getByRole("button", { name: "Report" })).toBeVisible();
  await expect(post.getByRole("button", { name: /^Block/ })).toHaveCount(0);
  await expect(post.getByRole("button", { name: "Edit" })).toHaveCount(0);

  await post.getByRole("button", { name: "Report" }).click();
  const dialog = reader.getByRole("dialog");
  await dialog.getByLabel("Reason").selectOption("other");
  await dialog.getByRole("button", { name: "Send report" }).click();
  await expect(reader.getByText("Thanks for reporting")).toBeVisible();
});
