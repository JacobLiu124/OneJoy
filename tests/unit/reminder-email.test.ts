import { describe, expect, test } from "vitest";
import { reminderEmail, type Reminder } from "../../supabase/functions/debate-reminders/email";

const SITE = "https://onejoy.test";
const reminder: Reminder = {
  id: "r1",
  email: "ruth@test.local",
  display_name: "Ruth",
  timezone: "Pacific/Auckland",
  debate_id: "d1",
  statement: "Infants should be baptised.",
  is_hidden: false,
  side: "affirmative",
  is_closing: false,
  deadline: "2026-12-16T08:40:00Z",
};
const early = new Date("2026-12-16T05:40:30Z");
const make = (change: Partial<Reminder> = {}, now = early) =>
  reminderEmail({ ...reminder, ...change }, SITE, now);

describe("reminder email", () => {
  test("gives the time where the reader lives", () => {
    const email = make();
    expect(email.subject).toBe("Your team has until 9:40 pm: Infants should be baptised.");
    for (const body of [email.html, email.text]) {
      expect(body).toContain("9:40 pm on Wednesday 16 December (Auckland time)");
    }
    expect(make({ timezone: "America/New_York" }).text).toContain(
      "3:40 am on Wednesday 16 December (New York time)",
    );
    expect(make({ timezone: "America/Argentina/Buenos_Aires" }).text).toContain("(Buenos Aires time)");
  });

  test("uses UTC for a timezone it doesn't know", () => {
    expect(make({ timezone: "Mars/Olympus" }).text).toContain("8:40 am on Wednesday 16 December (UTC time)");
    expect(make({ timezone: "UTC" }).text).toContain("(UTC time)");
  });

  test.each([
    ["2026-12-16T05:40:30Z", "3 hours left"],
    ["2026-12-16T06:30:00Z", "2 hours left"],
    ["2026-12-16T07:35:00Z", "1 hour left"],
    ["2026-12-16T08:00:00Z", "Less than an hour left"],
  ])("sent at %s, it says %s", (now, words) => {
    const email = make({}, new Date(now));
    expect(email.html).toContain(`${words} to send your point`);
    expect(email.text).toContain(`${words} to send your point`);
  });

  test("a hidden debate keeps its title out of the subject", () => {
    const email = make({ is_hidden: true });
    expect(email.subject).toBe("Your team has until 9:40 pm");
    expect(email.html).toContain("Infants should be baptised.");
    expect(email.text).toContain("Infants should be baptised.");
  });

  test("says what happens when time runs out", () => {
    expect(make().text).toContain("If no point is sent by then, the debate goes to the other side.");
    const closing = make({ is_closing: true });
    for (const body of [closing.html, closing.text]) {
      expect(body).toContain("3 hours left for your closing statement");
      expect(body).toContain("it's left blank");
      expect(body).not.toContain("goes to the other side");
    }
  });

  test("a title can't change the email around it", () => {
    const email = make({ statement: `Is <b>"grace"</b> & works\r\nBcc: x@y.z enough? See evil.example/now` });
    expect(email.subject).not.toMatch(/[\r\n]/);
    expect(email.html).toContain("Is &lt;b&gt;&quot;grace&quot;&lt;/b&gt; &amp; works Bcc:");
    expect(email.html).not.toContain("<b>");
    // Mail apps turn web addresses into links, which would put a stranger's link under our name.
    for (const body of [email.html, email.text]) expect(body).not.toContain("evil.example");
  });

  test("looks like our other emails, in light and dark mail apps", () => {
    const { html } = make();
    expect(html).toMatch(/^<!doctype html>/i);
    expect(html).toMatch(/<img[^>]+src="https:\/\/onejoy\.test\/email\/onejoy-logo\.png"[^>]+alt="OneJoy"/);
    expect(html).toContain('name="color-scheme" content="light dark"');
    expect(html).toContain("prefers-color-scheme: dark");
    expect(html).toContain("background: #fbe106");
    expect(html.split("https://onejoy.test/debates/d1").length - 1).toBe(2);
    expect(html).toContain('href="https://onejoy.test/settings"');
  });

  test("has a plain version with everything in it", () => {
    const { text } = make();
    expect(text).toContain("https://onejoy.test/debates/d1");
    expect(text).toContain("https://onejoy.test/settings");
    expect(text).toContain("because you're on the affirmative team");
    expect(text).not.toMatch(/<[a-z]/i);
  });
});
