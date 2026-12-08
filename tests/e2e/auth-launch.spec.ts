import { type Browser, expect, type Page, test } from "@playwright/test";

const run = Date.now().toString(36);
const MAILPIT = "http://127.0.0.1:54324";
const RESET_SENT =
  "If there's an account for that email, we've sent a link to reset your password. It works for one hour.";

async function signUp(browser: Browser, name: string, password = "e2e-password-123") {
  const page = await (await browser.newContext()).newPage();
  await fillSignUp(page, name, password);
  await expect(page).toHaveURL(/\/today$/);
  return { page, email: `${name.toLowerCase()}_${run}@e2e.local`, password };
}

async function requestReset(page: Page, email: string) {
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toHaveText(RESET_SENT);
}

/** The newest reset link Mailpit holds for this address. */
async function resetLink(email: string): Promise<string> {
  let link: string | undefined;
  await expect(async () => {
    const list = await (
      await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)
    ).json();
    const id = list.messages?.[0]?.ID;
    expect(id).toBeTruthy();
    const msg = await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json();
    link = (msg.Text as string).match(/https?:\/\/\S+type=recovery\S*/)?.[0];
    expect(link).toBeTruthy();
  }).toPass({ timeout: 15_000 });
  return link!;
}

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

test("sign-in links to forgot password", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
});

test("forgot password says the same whatever email you give", async ({ browser, page }) => {
  const { page: own, email } = await signUp(browser, "Uma");
  await own.context().close();
  await requestReset(page, `nobody_${run}@e2e.local`);
  await requestReset(page, `  ${email.toUpperCase()} `);
  if (process.env.DEMO_EMAIL) await requestReset(page, process.env.DEMO_EMAIL);
});

test("a known email gets a reset link", async ({ browser, page }) => {
  const { page: own, email } = await signUp(browser, "Kit");
  await own.context().close();
  await requestReset(page, email);
  expect(await resetLink(email)).toContain("/auth/confirm?token_hash=");
});
