import { type Browser, expect, type Page, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const run = Date.now().toString(36);
const MAILPIT = "http://127.0.0.1:54324";
const EXPIRED = "That reset link has expired or was already used. Ask for a new one.";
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

test("sign-up refuses a password with no symbol", async ({ page }) => {
  await fillSignUp(page, "Lea", "NoSymbolHere123");
  await expect(page.getByText("Include at least one symbol, like ! ? # or @.")).toBeVisible();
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

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("a reset link lets you set a new password, once", async ({ browser, page }) => {
  const { page: own, email, password } = await signUp(browser, "Ron");
  await own.context().close();
  await requestReset(page, email);
  const link = await resetLink(email);

  await page.goto(link);
  await expect(page).toHaveURL(/\/reset-password$/);
  await page.getByLabel("New password").fill("New-Pass-4567");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page).toHaveURL(/\/today$/);

  const other = await (await browser.newContext()).newPage();
  await signIn(other, email, password);
  await expect(other.getByText(/incorrect|wrong|invalid/i)).toBeVisible();
  await signIn(other, email, "New-Pass-4567");
  await expect(other).toHaveURL(/\/today$/);

  const again = await (await browser.newContext()).newPage();
  await again.goto(link);
  await expect(again).toHaveURL(/\/forgot-password\?expired=1$/);
  await expect(again.getByText(EXPIRED)).toBeVisible();
});

test("a normal signed-in session can't use the reset page", async ({ browser }) => {
  const { page } = await signUp(browser, "Sal");
  await page.goto("/reset-password");
  await expect(page.getByText(EXPIRED)).toBeVisible();
  await expect(page.getByLabel("New password")).toHaveCount(0);
});

test("resetting signs out your other devices", async ({ browser, page }) => {
  const { page: laptop, email } = await signUp(browser, "Dev");
  await requestReset(page, email);
  await page.goto(await resetLink(email));
  await page.getByLabel("New password").fill("New-Pass-4567");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page).toHaveURL(/\/today$/);
  // The laptop's access token stays valid until it expires, but its session should be revoked: its
  // refresh token must no longer work.
  const parts = (await laptop.context().cookies())
    .filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name))
    .sort((x, y) => x.name.localeCompare(y.name));
  const raw = parts.map((c) => c.value).join("");
  const session = JSON.parse(Buffer.from(raw.replace(/^base64-/, ""), "base64url").toString());
  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_local_e2e",
    { auth: { persistSession: false } },
  );
  const { error } = await sb.auth.refreshSession({ refresh_token: session.refresh_token });
  expect(error).not.toBeNull();
});

test("reset refuses a password with no symbol", async ({ browser, page }) => {
  const { page: own, email } = await signUp(browser, "Pip");
  await own.context().close();
  await requestReset(page, email);
  await page.goto(await resetLink(email));
  await page.getByLabel("New password").fill("NoSymbolHere123");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Include at least one symbol, like ! ? # or @.")).toBeVisible();
});

test("reopening a used reset link while signed in says it expired", async ({ browser, page }) => {
  const { page: own, email } = await signUp(browser, "Zed");
  await own.context().close();
  await requestReset(page, email);
  const link = await resetLink(email);
  await page.goto(link);
  await page.getByLabel("New password").fill("New-Pass-4567");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page).toHaveURL(/\/today$/);
  await page.goto(link);
  await expect(page.getByText(EXPIRED)).toBeVisible();
});

test("a signed-in person can ask for a reset link", async ({ browser }) => {
  const { page } = await signUp(browser, "Ivy");
  await page.goto("/forgot-password");
  await expect(page).toHaveURL(/\/forgot-password$/);
  await expect(page.getByRole("button", { name: "Send reset link" })).toBeVisible();
});
