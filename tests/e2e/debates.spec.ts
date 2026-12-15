import { expect, type Page, test } from "@playwright/test";
import {
  addPerson,
  db,
  expectNoSideScroll,
  hoursFromNow,
  idOf,
  key,
  NEEDS_KEY,
  passTime,
  putDebate,
  run,
  signUp,
} from "./debate-helpers";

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

test("a debate's card lifts under the pointer, presses in, and opens from anywhere on it", async () => {
  await jon.goto("/debates");
  const card = jon.locator("article", { hasText: statement });
  await card.scrollIntoViewIfNeeded();
  // How far it has moved, in pixels: negative is up.
  const lift = () => card.evaluate((el) => parseFloat(getComputedStyle(el).translate.split(" ")[1] ?? "0"));
  await jon.mouse.move(0, 0);
  await expect.poll(lift).toBe(0);
  const box = (await card.boundingBox())!;
  // The bottom right corner, away from the title.
  await jon.mouse.move(box.x + box.width - 12, box.y + box.height - 12);
  await expect.poll(lift).toBeLessThan(0);
  await jon.mouse.down();
  await expect.poll(lift).toBe(0);
  await jon.mouse.up();
  await expect(jon).toHaveURL(/\/debates\/[0-9a-f-]{36}/);
  await expect(jon.getByRole("heading", { level: 1 })).toHaveText(statement);

  for (const width of [320, 375, 768, 1024, 1440]) {
    await jon.setViewportSize({ width, height: 900 });
    await jon.goto("/debates");
    await expect(card).toBeVisible();
    await expectNoSideScroll(jon);
  }
  await jon.setViewportSize({ width: 1280, height: 900 });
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

// ---------- one debate ----------
const draftBox = (page: Page) => page.getByRole("textbox", { name: "Your team's answer" });

/** On a side of one, writing and sending is one person's job. */
async function send(page: Page, id: string, text: string, label = "Your team's answer") {
  await page.goto(`/debates/${id}`);
  await page.getByRole("textbox", { name: label }).fill(text);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("textbox", { name: label })).toHaveCount(0);
}

test("two people play a whole debate", async () => {
  test.setTimeout(120_000);
  const id = await putDebate(`Whole ${run}`, ["Ivy"], ["Jon"], {
    team_size: 1,
    phase: "running",
    turn_no: 1,
    deadline: hoursFromNow(11.5),
  });
  await jon.goto(`/debates/${id}`);
  await expect(jon.getByText("Round 1 of 3. The affirmative team is writing.")).toBeVisible();
  await expect(jon.getByText(/^11h (29|30)m left$/)).toBeVisible();
  await expect(draftBox(jon)).toHaveCount(0);

  await send(ivy, id, "First point, from @john3:16");
  await jon.goto(`/debates/${id}`);
  await expect(jon.getByText("It's your team's turn. Answer Ivy's first point.")).toBeVisible();
  // Scripture opens in the same card as everywhere else.
  await jon.getByRole("button", { name: "John 3:16" }).click();
  await expect(jon.getByRole("dialog", { name: "John 3:16" })).toBeVisible();
  await jon.keyboard.press("Escape");

  await send(jon, id, "Second point");
  await send(ivy, id, "Third point");
  await send(jon, id, "Fourth point");
  await send(ivy, id, "Fifth point");
  await send(jon, id, "Sixth point");

  const closing = "Your team's closing statement";
  await expect(jon.getByRole("textbox", { name: closing })).toBeVisible();
  await expect(
    jon.getByText("Say something kind about the other side, and what you learned from them."),
  ).toBeVisible();
  await send(jon, id, "Ivy was fair throughout.", closing);
  await expect(jon.getByText("Ivy was fair throughout.")).toBeVisible();

  // Ivy can't read it until hers is in.
  await ivy.goto(`/debates/${id}`);
  await expect(ivy.getByRole("textbox", { name: closing })).toBeVisible();
  await expect(ivy.getByText("Ivy was fair throughout.")).toHaveCount(0);
  await send(ivy, id, "Jon taught me a lot.", closing);

  await expect(ivy.getByText("Both sides finished. No winner is chosen.")).toBeVisible();
  await expect(ivy.getByText("Ivy was fair throughout.")).toBeVisible();
  await expect(ivy.getByText("Jon taught me a lot.")).toBeVisible();
});

test("a missed turn and a debate nobody joined both say why they ended", async () => {
  const missed = await putDebate(`Missed ${run}`, ["Wren"], ["Jon"], {
    phase: "running",
    turn_no: 2,
    deadline: hoursFromNow(1),
  });
  await passTime(missed, "deadline");
  await ivy.goto(`/debates/${missed}`);
  await expect(
    ivy.getByText("The negative team did not respond. The debate goes to the affirmative team."),
  ).toBeVisible();

  const alone = await putDebate(`Alone ${run}`, ["Wren"], []);
  await passTime(alone, "starts_at");
  await ivy.goto(`/debates/${alone}`);
  await expect(ivy.getByText("Nobody took the other side.")).toBeVisible();
});

test("a team of two: one writes, the other sees it locked, then approves it", async () => {
  const id = await putDebate(`Team ${run}`, ["Ivy", "Jon"], ["Wren"], {
    phase: "running",
    turn_no: 1,
    deadline: hoursFromNow(11),
  });
  // Both have the empty box open. Ivy writes first.
  await jon.goto(`/debates/${id}`);
  await expect(draftBox(jon)).toBeVisible();
  await ivy.goto(`/debates/${id}`);
  await draftBox(ivy).fill("Our point, quoting @john3:16.");
  await expect(ivy.getByText("Saved", { exact: true })).toBeVisible();

  // Jon's page is out of date: what he types is kept, and nothing of Ivy's is lost.
  await draftBox(jon).fill("Jon's own words");
  await expect(jon.getByText("Ivy is writing.")).toBeVisible();
  await expect(draftBox(jon)).toHaveValue("Jon's own words");
  await jon.getByRole("button", { name: "Show the team's version" }).click();
  await expect(draftBox(jon)).toHaveCount(0);
  await expect(jon.getByText("Our point, quoting")).toBeVisible();

  await ivy.getByRole("button", { name: "Ready for Jon to approve" }).click();
  await expect(ivy.getByText("Waiting for Jon to approve it.")).toBeVisible();
  await jon.reload();
  await expect(jon.getByText("Ivy says this is ready.")).toBeVisible();
  jon.once("dialog", (d) => d.accept());
  await jon.getByRole("button", { name: "Approve and send" }).click();
  await expect(jon.getByText("Ivy, approved by Jon")).toBeVisible();
  await expect(jon.getByText("Round 1 of 3. The negative team is answering.")).toBeVisible();
});

test("an earlier version can be brought back", async () => {
  const id = await putDebate(`Versions ${run}`, ["Ivy", "Jon"], ["Wren"], {
    phase: "running",
    turn_no: 1,
    deadline: hoursFromNow(11),
  });
  await ivy.goto(`/debates/${id}`);
  await draftBox(ivy).fill("A good long draft that took an hour to write.");
  await expect(ivy.getByText("Saved", { exact: true })).toBeVisible();
  await draftBox(ivy).fill("oops");
  await expect(ivy.getByText("Not saved yet")).toBeVisible();
  await expect(ivy.getByText("Saved", { exact: true })).toBeVisible();
  await ivy.getByRole("button", { name: "Earlier versions" }).click();
  await ivy.getByRole("dialog").getByRole("button", { name: "Bring this one back" }).click();
  await expect(draftBox(ivy)).toHaveValue("A good long draft that took an hour to write.");
  await expect(ivy.getByText("Saved", { exact: true })).toBeVisible();
});

test("a captain can send alone once three hours are left", async () => {
  const id = await putDebate(`Three ${run}`, ["Ivy", "Wren"], ["Jon"], {
    phase: "running",
    turn_no: 1,
    deadline: hoursFromNow(4),
  });
  await ivy.goto(`/debates/${id}`);
  await draftBox(ivy).fill("Nobody else is awake.");
  await expect(ivy.getByRole("button", { name: "Ready for Wren to approve" })).toBeVisible();
  await expect(ivy.getByRole("button", { name: "Send it now" })).toHaveCount(0);
  await db()
    .from("debates")
    .update({ deadline: hoursFromNow(2.9) })
    .eq("id", id);
  await ivy.reload();
  await draftBox(ivy).fill("Nobody else is awake.");
  ivy.once("dialog", (d) => d.accept());
  await ivy.getByRole("button", { name: "Send it now" }).click();
  await expect(ivy.getByText("Round 1 of 3. The negative team is answering.")).toBeVisible();
});

/** A running debate where it's the affirmative's first turn. */
const firstTurn = (name: string, team: string[], hours = 11) =>
  putDebate(`${name} ${run}`, team, ["Wren"], {
    phase: "running",
    turn_no: 1,
    deadline: hoursFromNow(hours),
  });

/** Makes the page's own calls to the server slow, as on a weak signal. */
const slowly = (page: Page, ms: number) =>
  page.route("**/debates/**", async (route) => {
    if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, ms));
    await route.continue();
  });

test("losing the connection never loses what you wrote", async () => {
  const id = await firstTurn("Signal", ["Ivy"]);
  const page = await ivy.context().newPage();
  await page.clock.install();
  await page.goto(`/debates/${id}`);
  await draftBox(page).fill("Written on the train.");
  await page.clock.runFor(3000);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  await page.context().setOffline(true);
  await draftBox(page).fill("Written on the train, in a tunnel.");
  await page.clock.runFor(3000);
  await expect(page.getByText(/We couldn't save just now/)).toBeVisible();
  // The page looks for news every 30 seconds. With no connection it has to stay put.
  await page.clock.runFor(31_000);
  await page.waitForTimeout(500);
  await expect(draftBox(page)).toHaveValue("Written on the train, in a tunnel.");
  // Sending fails politely too.
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText(/We couldn't reach OneJoy/)).toBeVisible();
  await expect(draftBox(page)).toHaveValue("Written on the train, in a tunnel.");

  // Even if the browser throws the page away, the words come back and save themselves.
  await page.context().setOffline(false);
  await page.reload();
  await expect(draftBox(page)).toHaveValue("Written on the train, in a tunnel.");
  await page.clock.runFor(3000);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  const { data } = await db().from("debate_drafts").select("body").eq("debate_id", id).single();
  expect(data!.body).toBe("Written on the train, in a tunnel.");
  await page.close();
});

test("on a slow connection, the last words typed go out too", async () => {
  const id = await firstTurn("Slow", ["Ivy"]);
  const page = await ivy.context().newPage();
  await page.goto(`/debates/${id}`);
  await slowly(page, 1500);
  await draftBox(page).fill("One.");
  await expect(page.getByText("Saving…")).toBeVisible();
  await draftBox(page).fill("One. Two.");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Send", exact: true }).click();
  // Nobody can add words that wouldn't be in what was sent.
  await expect(draftBox(page)).not.toBeEditable();
  // Two saves and the send, each slowed down.
  await expect(page.getByText("Round 1 of 3. The negative team is answering.")).toBeVisible({
    timeout: 20_000,
  });
  const { data } = await db().from("debate_points").select("body").eq("debate_id", id).single();
  expect(data!.body).toBe("One. Two.");
  await page.close();
});

test("approving a draft that has changed sends nothing and shows the new one", async () => {
  const id = await firstTurn("Stale", ["Ivy", "Jon"]);
  await ivy.goto(`/debates/${id}`);
  await draftBox(ivy).fill("First version.");
  await ivy.getByRole("button", { name: "Ready for Jon to approve" }).click();
  await expect(ivy.getByText("Waiting for Jon to approve it.")).toBeVisible();
  await jon.goto(`/debates/${id}`);
  await expect(jon.getByText("First version.")).toBeVisible();

  await ivy.getByRole("button", { name: "Keep editing" }).click();
  await draftBox(ivy).fill("Second version.");
  await ivy.getByRole("button", { name: "Ready for Jon to approve" }).click();
  await expect(ivy.getByText("Waiting for Jon to approve it.")).toBeVisible();
  jon.once("dialog", (d) => d.accept());
  await jon.getByRole("button", { name: "Approve and send" }).click();
  await expect(jon.getByText(/A teammate changed the draft/)).toBeVisible();
  await expect(jon.getByText("Second version.")).toBeVisible();
  const { data } = await db().from("debate_points").select("id").eq("debate_id", id);
  expect(data).toEqual([]);
});

test("a team is never stuck waiting for someone who isn't there", async () => {
  // Jon wrote something and shut his laptop. With under three hours left, Ivy can send what's saved.
  const late = await firstTurn("Laptop", ["Ivy", "Jon"], 2.5);
  await jon.goto(`/debates/${late}`);
  await draftBox(jon).fill("Nearly there.");
  await expect(jon.getByText("Saved", { exact: true })).toBeVisible();
  await ivy.goto(`/debates/${late}`);
  await expect(ivy.getByText("Jon is writing.")).toBeVisible();
  ivy.once("dialog", (d) => d.accept());
  await ivy.getByRole("button", { name: "Send it now" }).click();
  await expect(ivy.getByText("Round 1 of 3. The negative team is answering.")).toBeVisible();

  // Only the person who wrote it says it's ready, until someone else changes it.
  const id = await firstTurn("Alone", ["Ivy", "Jon"]);
  await jon.goto(`/debates/${id}`);
  await draftBox(jon).fill("Jon's answer.");
  await expect(jon.getByText("Saved", { exact: true })).toBeVisible();
  await db().from("debate_drafts").update({ locked_by: null, locked_until: null }).eq("debate_id", id);
  await ivy.goto(`/debates/${id}`);
  await expect(draftBox(ivy)).toHaveValue("Jon's answer.");
  const ready = ivy.getByRole("button", { name: "Ready for Jon to approve" });
  await expect(ready).toHaveCount(0);
  await expect(ivy.getByText(/Jon wrote this, so Jon has to say it's ready/)).toBeVisible();
  await draftBox(ivy).fill("Jon's answer, and mine.");
  await ready.click();
  await expect(ivy.getByText("Waiting for Jon to approve it.")).toBeVisible();

  // Jon leaves, so there's nobody to wait for.
  await db()
    .from("debate_members")
    .update({ left_at: new Date().toISOString() })
    .match({ debate_id: id, user_id: await idOf("Jon") });
  await ivy.reload();
  await expect(ivy.getByRole("button", { name: "Send", exact: true })).toBeVisible();
});

test("readers comment under each side's point, folded away until opened", async () => {
  const id = await putDebate(`Reader ${run}`, ["Ivy"], ["Wren"], {
    phase: "running",
    turn_no: 1,
    deadline: hoursFromNow(11),
    team_size: 1,
  });
  await jon.goto(`/debates/${id}`);
  await expect(jon.getByText(/comment/i)).toHaveCount(0);
  await send(ivy, id, "A point worth talking about.");
  await db()
    .from("debate_points")
    .insert({
      debate_id: id,
      turn_no: 2,
      side: "negative",
      body: "An answer.",
      author_id: await idOf("Wren"),
    });
  await db().from("debates").update({ turn_no: 3 }).eq("id", id);

  await jon.goto(`/debates/${id}`);
  const half = (page: Page, point: string) => page.getByRole("article").filter({ hasText: point });
  const first = half(jon, "A point worth talking about.");
  const answer = half(jon, "An answer.");
  const box = (side: string) => jon.getByRole("textbox", { name: `Your comment on the ${side}'s point` });
  await expect(box("affirmative")).toBeHidden();
  await first.getByText("Add a comment").click();
  await expect(box("affirmative")).toBeVisible();
  await expect(box("negative")).toBeHidden();

  // What's typed survives losing the connection and the page.
  await box("affirmative").fill("That helped me.");
  await jon.context().setOffline(true);
  await first.getByRole("button", { name: "Post comment" }).click();
  await expect(first.getByText(/We couldn't reach OneJoy/)).toBeVisible();
  await jon.context().setOffline(false);
  await jon.reload();
  await first.getByText("Add a comment").click();
  await expect(box("affirmative")).toHaveValue("That helped me.");
  await first.getByRole("button", { name: "Post comment" }).click();
  await expect(first.getByText("That helped me.")).toBeVisible();
  await expect(first.getByText("You've commented on this point.")).toBeVisible();

  // The other side's point takes its own.
  await answer.getByText("Add a comment").click();
  await box("negative").fill("This misses verse 3.");
  await answer.getByRole("button", { name: "Post comment" }).click();
  await expect(answer.getByText("This misses verse 3.")).toBeVisible();

  // Debaters read comments but don't write them, and they're folded for everyone.
  await ivy.goto(`/debates/${id}`);
  const seen = half(ivy, "A point worth talking about.");
  await expect(seen.getByText("That helped me.")).toBeHidden();
  await seen.getByText("1 comment", { exact: true }).click();
  await expect(seen.getByText("That helped me.")).toBeVisible();
  await expect(ivy.getByRole("textbox", { name: /Your comment/ })).toHaveCount(0);

  await first.getByRole("button", { name: "Delete" }).click();
  await expect(jon.getByText("That helped me.")).toHaveCount(0);
  await expect(box("affirmative")).toHaveCount(0);
});

test("asking to join, being accepted, and giving away a called-out person's seat", async () => {
  // The tests above left Jon in more than the three unfinished debates anyone may have.
  await db().from("debates").delete().like("statement", `%${run}`);
  const id = await putDebate(`Joining ${run}`, ["Ivy"], []);
  await ivy.goto(`/debates/${id}`);
  const invite = ivy.getByRole("group", { name: "Invite someone to the negative" });
  await invite.getByLabel("Username").fill(`wren_${run}`);
  await invite.getByRole("button", { name: "Call out" }).click();
  await expect(ivy.getByText(/Wren was called out to captain/)).toBeVisible();

  await db().from("debates").update({ team_size: 1 }).eq("id", id);
  await jon.goto(`/debates/${id}`);
  await jon.getByRole("button", { name: "Ask to join the negative" }).click();
  await jon.getByLabel("Why would you like to join?").fill("I've studied this one.");
  await jon.getByRole("button", { name: "Ask to join", exact: true }).click();
  await expect(jon.getByText("You've asked to join the negative.")).toBeVisible();

  await ivy.reload();
  await expect(ivy.getByText("I've studied this one.")).toBeVisible();
  const asked: string[] = [];
  ivy.once("dialog", (d) => {
    asked.push(d.message());
    void d.accept();
  });
  await ivy.getByRole("button", { name: "Accept" }).click();
  await expect(ivy.getByText(/Wren was called out/)).toHaveCount(0);
  expect(asked[0]).toContain("hasn't answered yet");
  await expect(ivy.getByRole("main").getByText("Jon", { exact: true })).toBeVisible();

  // Before the start, people can leave and ask to come back. After it, leaving is final.
  const warned: string[] = [];
  const leave = async () => {
    jon.once("dialog", (d) => {
      warned.push(d.message());
      void d.accept();
    });
    await jon.getByRole("button", { name: "Leave this debate" }).click();
    await expect(jon).toHaveURL(/tab=mine/);
  };
  await jon.reload();
  await leave();
  expect(warned[0]).toContain("You can ask to come back until it starts.");
  await jon.goto(`/debates/${id}`);
  await expect(jon.getByRole("button", { name: "Ask to join the negative" })).toBeVisible();

  const started = await putDebate(`Started ${run}`, ["Wren"], ["Jon", "Ivy"], {
    phase: "running",
    turn_no: 1,
    deadline: hoursFromNow(11),
  });
  await jon.goto(`/debates/${started}`);
  await leave();
  expect(warned[1]).toContain("You can't come back to it.");
  await jon.goto(`/debates/${started}`);
  await expect(jon.getByText(/You left this debate/)).toBeVisible();

  ivy.once("dialog", (d) => d.accept());
  await ivy.getByRole("button", { name: "Cancel this debate" }).click();
  await expect(ivy).toHaveURL(/tab=mine/);
  // The page just left stays mounted but hidden, so look for what's on screen.
  await expect(ivy.getByRole("heading", { name: "Debates", exact: true })).toBeVisible();
  await expect(ivy.getByRole("link", { name: `Joining ${run}` })).toHaveCount(0);
});

test("a debate fits every screen, with two 500-word points", async () => {
  const long = Array.from({ length: 5 }, () => `${"grace ".repeat(99)}end.`).join("\n\n");
  const id = await putDebate(`Long ${run}`, ["Ivy"], ["Wren"], {
    phase: "running",
    turn_no: 3,
    deadline: hoursFromNow(11),
  });
  await db()
    .from("debate_points")
    .insert([
      { debate_id: id, side: "affirmative", turn_no: 1, body: long, author_id: await idOf("Ivy") },
      { debate_id: id, side: "negative", turn_no: 2, body: long, author_id: await idOf("Wren") },
    ]);
  for (const [width, columns] of [
    [320, 1],
    [768, 1],
    [1024, 1],
    [1280, 2],
    [1920, 2],
  ]) {
    await ivy.setViewportSize({ width, height: 900 });
    await ivy.goto(`/debates/${id}`);
    const more = ivy.getByRole("button", { name: "Read the whole point (500 words)" });
    await expect(more).toHaveCount(2);
    await expectNoSideScroll(ivy);
    const [a, b] = [(await more.nth(0).boundingBox())!, (await more.nth(1).boundingBox())!];
    expect(Math.abs(a.y - b.y) < 5 ? 2 : 1, `columns at ${width}`).toBe(columns);
    await ivy.evaluate(() => (document.documentElement.dataset.text = "150"));
    await expectNoSideScroll(ivy);
  }
  await ivy.setViewportSize({ width: 1280, height: 900 });
  await ivy.getByRole("button", { name: "Read the whole point (500 words)" }).first().click();
  await expect(ivy.getByRole("button", { name: "Show less" })).toBeVisible();
});
