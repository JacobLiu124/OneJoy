import { expect, test } from "@playwright/test";
import { addPerson, db, hoursFromNow, key, NEEDS_KEY, putDebate, run } from "./debate-helpers";

// The whole path: the timer, the Edge Function, and a real inbox (Mailpit, part of local Supabase).
test.describe.configure({ mode: "serial" });
test.skip(!key, NEEDS_KEY);

const MAILPIT = "http://127.0.0.1:54324/api/v1";
const API = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const nearlyOut = {
  phase: "running",
  turn_no: 1,
  starts_at: hoursFromNow(-10),
  deadline: hoursFromNow(2.99),
};

type Message = { ID: string; Subject: string; To: { Address: string }[] };
/** Everything sent about one debate. */
async function emails(title: string): Promise<Message[]> {
  const found = await fetch(`${MAILPIT}/search?query=${encodeURIComponent(`subject:"${title}"`)}`);
  return (await found.json()).messages;
}
const tick = async () => {
  const { error } = await db().rpc("debate_reminders_tick");
  if (error) throw error;
};
const to = (messages: Message[]) => messages.map((m) => m.To[0].Address).sort();
const address = (name: string) => `${name.toLowerCase()}_${run}@e2e.local`;

test.beforeAll(async () => {
  for (const name of ["Ivy", "Noa", "Oli"]) await addPerson(name);
});

test("a team with 3 hours left gets one email each", async ({ page }) => {
  const title = `Reminder ${run}`;
  const id = await putDebate(title, ["Ivy", "Noa"], ["Oli"], nearlyOut);
  await tick();
  await expect
    .poll(async () => to(await emails(title)), { timeout: 30_000 })
    .toEqual([address("Ivy"), address("Noa")]);

  // Asking again, from the timer or from outside, sends nothing more and says nothing about anyone.
  await tick();
  for (let i = 0; i < 10; i++) {
    const reply = await fetch(`${API}/functions/v1/debate-reminders`, { method: "POST" });
    expect(await reply.json()).toEqual({ ok: true });
  }
  const sent = await emails(title);
  expect(sent).toHaveLength(2);

  const message = await (await fetch(`${MAILPIT}/message/${sent[0].ID}`)).json();
  expect(message.From).toEqual({ Name: "OneJoy", Address: "onejoybible@gmail.com" });
  expect(message.Text).toContain("If no point is sent by then");
  const link = /https?:\/\/\S+\/debates\/\S+/.exec(message.Text)![0];
  expect(link).toBe(`http://localhost:3000/debates/${id}`);
  await page.setContent(message.HTML);
  await expect(page.getByRole("heading", { name: "3 hours left to send your point" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open the debate" })).toHaveAttribute("href", link);
});

test("no email once the point is in", async () => {
  const title = `Answered ${run}`;
  const id = await putDebate(title, ["Ivy"], ["Oli"], nearlyOut);
  await db()
    .from("debates")
    .update({ turn_no: 2, deadline: hoursFromNow(12) })
    .eq("id", id);
  await tick();
  // Something that is due, so we know the sender has been round.
  const after = `After ${run}`;
  await putDebate(after, ["Noa"], ["Oli"], nearlyOut);
  await tick();
  await expect.poll(async () => (await emails(after)).length, { timeout: 30_000 }).toBe(1);
  expect(await emails(title)).toHaveLength(0);
});
