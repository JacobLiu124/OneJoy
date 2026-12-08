import { expect, type Page, test } from "@playwright/test";

const run = Date.now().toString(36);

async function fillSignUp(page: Page, name: string, password: string) {
  await page.goto("/sign-up");
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Username").fill(`${name.toLowerCase()}_${run}`);
  await page.getByLabel("Email").fill(`${name.toLowerCase()}_${run}@e2e.local`);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
}

test("sign-up refuses a leaked password", async ({ page }) => {
  await fillSignUp(page, "Lea", "Pwned-Test-123");
  await expect(page.getByText("appeared in a data breach")).toBeVisible();
  await expect(page).toHaveURL(/\/sign-up/);
});
