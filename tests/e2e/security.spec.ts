import { expect, test } from "@playwright/test";

const run = Date.now().toString(36);

test("pages refuse to be framed and send the baseline security headers", async ({ request }) => {
  const res = await request.get("/sign-in");
  const headers = res.headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
});

test("a link to /auth/sign-out doesn't sign a real user out", async ({ page }) => {
  await page.goto("/sign-up");
  await page.getByLabel("Your name").fill("Sage");
  await page.getByLabel("Username").fill(`sage_${run}`);
  await page.getByLabel("Email").fill(`sage_${run}@e2e.local`);
  await page.getByLabel("Password").fill("e2e-password-123");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/today$/);

  // What another site's link or <img> would do: the session stays and Today still loads.
  await page.goto("/auth/sign-out");
  await expect(page).toHaveURL(/\/today$/);
  await page.reload();
  await expect(page).toHaveURL(/\/today$/);
});
