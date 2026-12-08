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

  // Every bad quote is listed under the box, in order; nothing is saved and the text stays.
  const bad = `Bad @john3:177 and @john22 but @rom8:28 ${run}`;
  await reflection.fill(bad);
  await page.getByRole("button", { name: "Save and share" }).click();
  const problems = page.getByRole("alert").filter({ hasText: "These quotes need fixing:" });
  await expect(problems.getByRole("listitem")).toHaveText([
    "@john3:177 — John 3:177 isn't in the NIV.",
    "@john22 — John has 21 chapters.",
  ]);
  await expect(reflection).toHaveValue(bad);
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
  await expect(card.getByRole("link", { name: /Read More/ })).toHaveAttribute(
    "href",
    "https://www.bible.com/bible/111/JHN.3.NIV",
  );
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
  await expect(page.getByRole("listitem").filter({ hasText: "John 3:177 isn't in the NIV." })).toBeVisible();
  await expect(edit).toHaveValue(`Now @john3:177 ${run}`);
});

test("a group post quotes a passage with @; bad quotes are listed", async ({ page }) => {
  await page.goto("/sign-up");
  await page.getByLabel("Your name").fill("Gale");
  await page.getByLabel("Username").fill(`gale_${run}`);
  await page.getByLabel("Email").fill(`gale_${run}@e2e.local`);
  await page.getByLabel("Password").fill("e2e-password-123");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/today$/);

  await page.goto("/groups/new");
  await page.getByLabel("Name").fill(`Quote Group ${run}`);
  await page.getByRole("button", { name: "Create group" }).click();
  // The first visit to a group page compiles it on the dev server, which can take over 5s in CI.
  await expect(page.getByRole("heading", { name: `Quote Group ${run}` })).toBeVisible({
    timeout: 20_000,
  });

  await expect(page.getByText("Quote a passage with @, like @john3:16.")).toBeVisible();
  const body = page.getByPlaceholder(/Share a prayer request/);
  const title = page.getByPlaceholder("Title (optional)");
  await title.fill(`Psalms ${run}`);
  const bad = `Try @ps151 and @xyz3:1 ${run}`;
  await body.fill(bad);
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByRole("alert").getByRole("listitem")).toHaveText([
    "@ps151 — Psalms has 150 chapters.",
    "@xyz3:1 — we don't know that book.",
  ]);
  await expect(body).toHaveValue(bad);
  await expect(title).toHaveValue(`Psalms ${run}`);

  await body.fill(`Praying @Psalm 23 for us ${run}`);
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(body).toHaveValue("");
  const post = page.locator("article", { hasText: `Praying` });
  const quote = post.getByRole("button", { name: "Psalm 23" });
  await expect(quote).toBeVisible();
  await quote.click();
  await expect(post.getByRole("dialog", { name: "Psalm 23" })).toBeVisible();
  await page.keyboard.press("Escape");

  // Editing a group post shows the quote as typed and checks it again.
  await post.getByLabel("More actions").click();
  await page.getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog").filter({ hasText: "Edit post" });
  const edit = dialog.getByRole("textbox").last();
  await expect(edit).toHaveValue(`Praying @Psalm23 for us ${run}`);
  await edit.fill(`Praying @Psalm 23:177 ${run}`);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByRole("listitem")).toHaveText(["@Psalm 23:177 — Psalm 23:177 isn't in the NIV."]);
  await expect(edit).toHaveValue(`Praying @Psalm 23:177 ${run}`);
});
