import { expect, type Page, test } from "@playwright/test";
import {
  addPerson,
  db,
  expectNoSideScroll,
  hoursFromNow,
  idOf,
  key,
  NEEDS_KEY,
  putDebate,
  run,
  signUp,
} from "./debate-helpers";

test.describe.configure({ mode: "serial" });
test.skip(!key, NEEDS_KEY);

let nell: Page;

test.beforeAll(async ({ browser }) => {
  nell = await signUp(browser, "Nell");
  await addPerson("Owen");
});

const icon = (name: string) => nell.getByRole("button", { name, exact: true });
const inbox = () => nell.getByRole("dialog", { name: "Inbox" });
const tab = (name: string) => inbox().getByRole("tab", { name, exact: true });
const todayTab = (name: RegExp) => nell.getByRole("navigation", { name: "Main" }).getByRole("link", { name });
const notice = async (kind: "info" | "warning", message: string) => {
  const { error } = await db()
    .from("notices")
    .insert({ user_id: await idOf("Nell"), kind, message });
  if (error) throw error;
};
const isLit = (name: string) => icon(name).evaluate((el) => getComputedStyle(el).backgroundImage !== "none");

test("with nothing waiting the icon isn't lit, and the Inbox stays off the page until it's opened", async () => {
  await nell.goto("/today");
  await expect(icon("Inbox, nothing new")).toBeVisible();
  expect(await isLit("Inbox, nothing new")).toBe(false);
  await expect(nell.getByText("Nothing needs you right now.")).toBeHidden();

  await icon("Inbox, nothing new").click();
  await expect(tab("Needs you")).toHaveAttribute("aria-selected", "true");
  await expect(inbox().getByText("Nothing needs you right now.")).toBeVisible();
  // The arrow keys swap sections too.
  await tab("Needs you").press("ArrowRight");
  await expect(tab("Updates")).toBeFocused();
  await expect(inbox().getByText("No updates yet.")).toBeVisible();
  await expect(inbox().getByText("Nothing needs you right now.")).toBeHidden();

  // Escape, the close button and a click outside all close it.
  await nell.keyboard.press("Escape");
  await expect(inbox()).toBeHidden();
  await expect(icon("Inbox, nothing new")).toBeFocused();
  await icon("Inbox, nothing new").click();
  await inbox().getByRole("button", { name: "Close" }).click();
  await expect(inbox()).toBeHidden();
  await icon("Inbox, nothing new").click();
  await expect(inbox()).toBeVisible();
  await nell.mouse.click(5, 5);
  await expect(inbox()).toBeHidden();
});

test("being called out lights the icon, and answering puts it out", async () => {
  const id = await putDebate(`Called ${run}`, ["Owen"], []);
  await db()
    .from("debate_requests")
    .insert({
      debate_id: id,
      user_id: await idOf("Nell"),
      side: "negative",
      kind: "call_out",
      as_captain: true,
    });
  await nell.goto("/today");
  await expect(icon("Inbox, 1 new")).toBeVisible();
  expect(await isLit("Inbox, 1 new")).toBe(true);
  await expect(todayTab(/^Today.*1 waiting$/)).toBeVisible();

  await icon("Inbox, 1 new").click();
  await expect(inbox().getByText(/Owen called you out to captain the negative in/)).toBeVisible();
  await expect(tab("Needs you, 1 waiting")).toBeVisible();
  // Looking at it isn't answering it, so it stays lit.
  await nell.keyboard.press("Escape");
  await expect(icon("Inbox, 1 new")).toBeVisible();

  await icon("Inbox, 1 new").click();
  await inbox().getByRole("button", { name: "Accept" }).click();
  await expect(inbox().getByText("Nothing needs you right now.")).toBeVisible();
  await nell.keyboard.press("Escape");
  await expect(icon("Inbox, nothing new")).toBeVisible();
  await expect(todayTab(/^Today$/)).toBeVisible();
});

test("your turn shows until the point is sent", async () => {
  const id = await putDebate(`Turn ${run}`, ["Nell"], ["Owen"], {
    team_size: 1,
    phase: "running",
    turn_no: 1,
    deadline: hoursFromNow(11.5),
  });
  await nell.goto("/today");
  await icon("Inbox, 1 new").click();
  await expect(inbox().getByText(/^11h (29|30)m left$/)).toBeVisible();
  // Underlined without hovering, so it's clear it can be clicked.
  await expect(inbox().getByRole("link", { name: /Turn/ })).toHaveCSS("text-decoration-line", "underline");
  await inbox().getByRole("link", { name: "Write your answer" }).click();
  await expect(nell).toHaveURL(new RegExp(`/debates/${id}$`));
  await nell.getByRole("textbox", { name: "Your team's answer" }).fill("First.");
  nell.once("dialog", (d) => d.accept());
  await nell.getByRole("button", { name: "Send", exact: true }).click();
  await expect(nell.getByText("Round 1 of 3. The negative team is answering.")).toBeVisible();
  await todayTab(/^Today/).click();
  // Following a link closed the popup, so it isn't in the way when they come back.
  await expect(icon("Inbox, nothing new")).toBeVisible();
  await expect(inbox()).toBeHidden();
});

test("news is an update, not a banner, and reading the updates marks them read", async () => {
  await notice("info", "Your church was approved.");
  await nell.goto("/today");
  await expect(nell.getByText("Your church was approved.")).toBeHidden();
  await expect(nell.getByRole("button", { name: "Got it" })).toHaveCount(0);

  // With only news waiting it opens on Updates. The light goes out at once; what was new stays marked.
  await icon("Inbox, 1 new").click();
  await expect(inbox().getByText("Your church was approved.")).toBeVisible();
  await expect(inbox().getByText("New", { exact: true })).toHaveCount(1);
  // The yellow dot has room: its outline isn't cut off by the edge of the list.
  const room = await inbox()
    .getByText("New", { exact: true })
    .evaluate(
      (el) =>
        el.parentElement!.getBoundingClientRect().left -
        el.closest("[role=tabpanel]")!.getBoundingClientRect().left,
    );
  expect(room).toBeGreaterThanOrEqual(2);
  await expect(tab("Updates")).toHaveAttribute("aria-selected", "true");
  await nell.keyboard.press("Escape");
  await expect(icon("Inbox, nothing new")).toBeVisible();
  await expect(todayTab(/^Today$/)).toBeVisible();
  await nell.reload();
  await icon("Inbox, nothing new").click();
  await tab("Updates").click();
  await expect(inbox().getByText("Your church was approved.")).toBeVisible();
  await expect(inbox().getByText("New", { exact: true })).toHaveCount(0);
});

test("with both waiting it opens on what needs you, and news stays new until it's looked at", async () => {
  await notice("info", "Something else.");
  const id = await putDebate(`Both ${run}`, ["Nell"], ["Owen"], {
    phase: "running",
    turn_no: 1,
    deadline: hoursFromNow(11),
  });
  await nell.goto("/debates");
  await todayTab(/^Today/).click();
  await expect(nell).toHaveURL(/\/today$/);
  await nell.reload();
  await icon("Inbox, 2 new").click();
  await expect(tab("Needs you, 1 waiting")).toHaveAttribute("aria-selected", "true");
  await nell.keyboard.press("Escape");
  await expect(icon("Inbox, 2 new")).toBeVisible();

  await icon("Inbox, 2 new").click();
  await tab("Updates, 1 new").click();
  await expect(inbox().getByText("Something else.")).toBeVisible();
  await expect(tab("Updates")).toBeVisible();
  // Leaving with the browser's Back button can't leave the next page stuck behind the popup.
  await nell.goBack();
  await expect(nell).toHaveURL(/\/debates$/);
  await nell.getByRole("link", { name: "Mine" }).click();
  await expect(nell).toHaveURL(/tab=mine$/);
  await todayTab(/^Today/).click();
  await expect(icon("Inbox, 1 new")).toBeVisible();
  await expect(inbox()).toBeHidden();
  await db().from("debates").delete().eq("id", id);
});

test("a moderator's warning is still the red banner", async () => {
  await notice("warning", "Please keep it kind.");
  await nell.goto("/today");
  await expect(nell.getByRole("alert").filter({ hasText: "Please keep it kind." })).toBeVisible();
  await icon("Inbox, nothing new").click();
  await tab("Updates").click();
  await expect(inbox().getByText("Please keep it kind.")).toHaveCount(0);
  await nell.keyboard.press("Escape");
  await nell.getByRole("button", { name: "I understand" }).click();
  await expect(nell.getByText("Please keep it kind.")).toHaveCount(0);
});

test("the icon holds still for people who ask for less motion, and Today fits a small phone", async () => {
  await putDebate(`Small ${run} with a statement long enough to wrap`, ["Nell"], ["Owen"], {
    phase: "running",
    turn_no: 1,
    deadline: hoursFromNow(11),
  });
  await nell.emulateMedia({ reducedMotion: "reduce" });
  await nell.setViewportSize({ width: 320, height: 800 });
  await nell.goto("/today");
  await expect(icon("Inbox, 1 new")).toBeVisible();
  const longest = await icon("Inbox, 1 new").evaluate((el) =>
    Math.max(
      0,
      ...[el, ...el.querySelectorAll("*")].map((n) => {
        const s = getComputedStyle(n);
        return s.animationName === "none" ? 0 : parseFloat(s.animationDuration);
      }),
    ),
  );
  expect(longest).toBeLessThan(0.01);
  await expectNoSideScroll(nell);
  await icon("Inbox, 1 new").click();
  const box = (await inbox().boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  expect(box.y + box.height).toBeLessThanOrEqual(800);
  for (const size of ["100", "150"]) {
    await nell.evaluate((s) => (document.documentElement.dataset.text = s), size);
    const sideways = await inbox().evaluate((el) =>
      Math.max(...[el, ...el.querySelectorAll("[role=tabpanel]")].map((n) => n.scrollWidth - n.clientWidth)),
    );
    expect(sideways, `at ${size}% text`).toBeLessThanOrEqual(0);
  }
});
