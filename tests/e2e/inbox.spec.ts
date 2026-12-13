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

const icon = (name: string) => nell.getByRole("link", { name, exact: true });
const inbox = () => nell.getByRole("region", { name: "Inbox" });
const todayTab = (name: RegExp) => nell.getByRole("navigation", { name: "Main" }).getByRole("link", { name });
const notice = async (kind: "info" | "warning", message: string) => {
  const { error } = await db()
    .from("notices")
    .insert({ user_id: await idOf("Nell"), kind, message });
  if (error) throw error;
};
const isLit = (name: string) => icon(name).evaluate((el) => getComputedStyle(el).backgroundImage !== "none");

test("with nothing waiting, the Inbox is one quiet line and the icon isn't lit", async () => {
  await nell.goto("/today");
  await expect(inbox().getByText("Nothing needs you right now.")).toBeVisible();
  await expect(icon("Inbox, nothing new")).toBeVisible();
  expect(await isLit("Inbox, nothing new")).toBe(false);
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
  await expect(inbox().getByText(/Owen called you out to captain the negative in/)).toBeVisible();

  await icon("Inbox, 1 new").click();
  await expect(inbox()).toBeFocused();
  // Looking at it isn't answering it, so it stays lit.
  await expect(icon("Inbox, 1 new")).toBeVisible();

  await inbox().getByRole("button", { name: "Accept" }).click();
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
  await expect(inbox().getByText(/^11h (29|30)m left$/)).toBeVisible();
  await inbox().getByRole("link", { name: "Write your answer" }).click();
  await expect(nell).toHaveURL(new RegExp(`/debates/${id}$`));
  await nell.getByRole("textbox", { name: "Your team's answer" }).fill("First.");
  nell.once("dialog", (d) => d.accept());
  await nell.getByRole("button", { name: "Send", exact: true }).click();
  await expect(nell.getByText("Round 1 of 3. The negative team is answering.")).toBeVisible();
  await todayTab(/^Today/).click();
  await expect(inbox().getByText("Nothing needs you right now.")).toBeVisible();
});

test("news is an update, not a banner, and opening the Inbox marks it read", async () => {
  await notice("info", "Your church was approved.");
  await nell.goto("/today");
  await expect(inbox().getByText("Your church was approved.")).toBeVisible();
  await expect(nell.getByText("Your church was approved.")).toHaveCount(1);
  await expect(nell.getByRole("button", { name: "Got it" })).toHaveCount(0);

  // The light goes out at once. What was new stays marked until the next visit.
  await icon("Inbox, 1 new").click();
  await expect(icon("Inbox, nothing new")).toBeVisible();
  await expect(todayTab(/^Today$/)).toBeVisible();
  await expect(inbox().getByText("New", { exact: true })).toHaveCount(1);
  await nell.reload();
  await expect(inbox().getByText("Your church was approved.")).toBeVisible();
  await expect(inbox().getByText("New", { exact: true })).toHaveCount(0);

  await notice("info", "Something else.");
  await nell.reload();
  await expect(icon("Inbox, 1 new")).toBeVisible();
  await inbox().getByRole("button", { name: "Mark as read" }).click();
  await expect(icon("Inbox, nothing new")).toBeVisible();
  await expect(inbox().getByText("New", { exact: true })).toHaveCount(0);
  await expect(inbox().getByRole("button", { name: "Mark as read" })).toHaveCount(0);
});

test("a moderator's warning is still the red banner", async () => {
  await notice("warning", "Please keep it kind.");
  await nell.goto("/today");
  await expect(nell.getByRole("alert").filter({ hasText: "Please keep it kind." })).toBeVisible();
  await expect(inbox().getByText("Please keep it kind.")).toHaveCount(0);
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
});
