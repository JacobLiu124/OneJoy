import { expect, test } from "@playwright/test";

// Quotes are checked offline here (YOUVERSION_FAKE=1, set in playwright.config.ts), so the YouVersion
// card's own text isn't asserted: only that the quote links and opens.
const run = Date.now().toString(36);

test("a reflection quotes a passage with @; bad quotes are refused", async ({ page }) => {
  await page.goto("/sign-up");
  await page.getByLabel("Your name").fill("Quinn");
  await page.getByLabel("Username").fill(`quinn_${run}`);
  await page.getByLabel("Email").fill(`quinn_${run}@e2e.local`);
  await page.getByLabel("Password").fill("e2e-password-123");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/today$/);

  await page.getByRole("button", { name: "Write a reflection" }).click();
  await expect(page.getByText("Quote a passage with @, like @john3:16.")).toBeVisible();
  await page.getByLabel("What you read").fill("John 3");
  const reflection = page.getByLabel("Your reflection (optional)");

  await reflection.fill(`Bad @john3:177 ${run}`);
  await page.getByRole("button", { name: "Save and share" }).click();
  await expect(page.getByText("We couldn't find John 3:177.")).toBeVisible();
  await expect(reflection).toHaveValue(`Bad @john3:177 ${run}`);
  await expect(page.getByRole("button", { name: "Log Read" })).toBeVisible();

  await reflection.fill(`Struck by @john3:16 today ${run}`);
  await page.getByRole("button", { name: "Save and share" }).click();
  await expect(page.getByText("Saved and shared to the Global thread.")).toBeVisible();

  const post = page.locator("article", { hasText: run });
  const quote = post.getByRole("button", { name: "John 3:16" });
  await expect(quote).toBeVisible();
  await quote.click();
  const card = post.getByRole("dialog", { name: "John 3:16" });
  await expect(card).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();

  // Editing shows quotes as typed; a bad quote is refused and what you typed stays.
  await post.getByLabel("More actions").click();
  await page.getByRole("button", { name: "Edit" }).click();
  const edit = page.getByRole("dialog").filter({ hasText: "Edit post" }).getByRole("textbox");
  await expect(edit).toHaveValue(`Struck by @John3:16 today ${run}`);
  await edit.fill(`Now @john3:177 ${run}`);
  await page
    .getByRole("dialog")
    .filter({ hasText: "Edit post" })
    .getByRole("button", { name: "Save" })
    .click();
  await expect(page.getByText("We couldn't find John 3:177.")).toBeVisible();
  await expect(edit).toHaveValue(`Now @john3:177 ${run}`);
});
