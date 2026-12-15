import { type Browser, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Moving deadlines and setting up people needs the local test database's admin key
// (CI exports it; locally: `npx supabase status`).
export const key = process.env.SUPABASE_SECRET_KEY;
export const NEEDS_KEY = "Set SUPABASE_SECRET_KEY to the local Supabase stack's secret key to run this test.";
export const run = Date.now().toString(36);
export const db = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321", key ?? "missing");

/** A signed-in person. Local sign-ups are limited, so debate tests share a few people. */
export async function signUp(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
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

/** Someone who never signs in, made straight in the database. Returns their id. */
export async function addPerson(name: string): Promise<string> {
  const username = `${name.toLowerCase()}_${run}`;
  const { data, error } = await db().auth.admin.createUser({
    email: `${username}@e2e.local`,
    password: "e2e-password-123",
    email_confirm: true,
    user_metadata: { username, display_name: name },
  });
  if (error) throw error;
  return data.user.id;
}

export async function idOf(name: string): Promise<string> {
  const { data } = await db()
    .from("profiles")
    .select("id")
    .eq("username", `${name.toLowerCase()}_${run}`)
    .single();
  return data!.id;
}

/** A debate straight into the database. The first name on each side is its captain. */
export async function putDebate(
  statement: string,
  affirmative: string[],
  negative: string[],
  set: Record<string, unknown> = {},
): Promise<string> {
  const ids = await Promise.all(affirmative.map(idOf));
  const { data, error } = await db()
    .from("debates")
    .insert({
      owner_id: ids[0],
      owner_side: "affirmative",
      statement,
      team_size: 2,
      turn_hours: 12,
      starts_at: hoursFromNow(48),
      ...set,
    })
    .select("id")
    .single();
  if (error) throw error;
  const negativeIds = await Promise.all(negative.map(idOf));
  const members = [
    ...ids.map((user_id, i) => ({ user_id, side: "affirmative", role: i ? "member" : "captain" })),
    ...negativeIds.map((user_id, i) => ({ user_id, side: "negative", role: i ? "member" : "captain" })),
  ].map((m) => ({ ...m, debate_id: data.id }));
  const added = await db().from("debate_members").insert(members);
  if (added.error) throw added.error;
  return data.id;
}

export const hoursFromNow = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();

/** Moves a debate's start or deadline into the past and runs the timer. */
export async function passTime(id: string, column: "starts_at" | "deadline") {
  await db()
    .from("debates")
    .update({ [column]: hoursFromNow(-0.01) })
    .eq("id", id);
  const { error } = await db().rpc("debates_tick");
  if (error) throw error;
}

export async function expectNoSideScroll(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(extra, `${page.url()} is wider than the screen`).toBeLessThanOrEqual(0);
}
