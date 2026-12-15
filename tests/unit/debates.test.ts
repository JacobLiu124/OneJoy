import { describe, expect, test } from "vitest";
import {
  leadOf,
  outcomeText,
  progressText,
  roundOf,
  sideToMove,
  timeLeft,
  turnName,
  turnShare,
  updateText,
  zonedToUtc,
} from "@/lib/debates";
import { countWords } from "@/lib/words";

describe("turns", () => {
  test("two turns a round, affirmative first", () => {
    expect([1, 2, 3, 4, 5, 6].map(roundOf)).toEqual([1, 1, 2, 2, 3, 3]);
    expect(sideToMove(1)).toBe("affirmative");
    expect(sideToMove(4)).toBe("negative");
  });

  test("each turn has a name", () => {
    expect([1, 4, 7].map(turnName)).toEqual([
      "Affirmative, round 1",
      "Negative, round 2",
      "Closing statements",
    ]);
  });
});

describe("the clock", () => {
  const at = (s: string) => new Date(`2026-12-15T${s}Z`);

  test("time left", () => {
    expect(timeLeft("2026-12-15T19:20:00Z", at("12:00:00"))).toBe("7h 20m left");
    expect(timeLeft("2026-12-15T14:00:00Z", at("12:00:00"))).toBe("2h left");
    expect(timeLeft("2026-12-15T12:45:00Z", at("12:00:00"))).toBe("45m left");
    expect(timeLeft("2026-12-15T12:00:30Z", at("12:00:00"))).toBe("Less than a minute left");
    expect(timeLeft("2026-12-15T11:59:00Z", at("12:00:00"))).toBe("Time's up");
  });

  test("how much of the turn has gone, from 0 to 1", () => {
    expect(turnShare("2026-12-15T18:00:00Z", 12, at("12:00:00"))).toBe(0.5);
    expect(turnShare("2026-12-15T11:00:00Z", 12, at("12:00:00"))).toBe(1);
    expect(turnShare("2026-12-16T01:00:00Z", 12, at("12:00:00"))).toBe(0);
  });
});

describe("a start time typed in someone's own timezone", () => {
  test("becomes the right moment", () => {
    expect(zonedToUtc("2026-12-17T18:00", "UTC")).toBe("2026-12-17T18:00:00.000Z");
    expect(zonedToUtc("2026-12-17T18:00", "America/New_York")).toBe("2026-12-17T23:00:00.000Z");
    expect(zonedToUtc("2026-07-17T18:00", "America/New_York")).toBe("2026-07-17T22:00:00.000Z");
    expect(zonedToUtc("2026-12-17T18:00", "Asia/Kolkata")).toBe("2026-12-17T12:30:00.000Z");
  });

  test("is right on the day the clocks change", () => {
    // New York springs forward at 2 am on 8 March 2026: 1 am is still EST, 3 am is EDT.
    expect(zonedToUtc("2026-03-08T01:00", "America/New_York")).toBe("2026-03-08T06:00:00.000Z");
    expect(zonedToUtc("2026-03-08T03:00", "America/New_York")).toBe("2026-03-08T07:00:00.000Z");
  });

  test("is empty when it isn't a date", () => {
    expect(zonedToUtc("", "UTC")).toBeNull();
    expect(zonedToUtc("soon", "UTC")).toBeNull();
  });
});

test("where a debate has got to", () => {
  expect(progressText({ phase: "running", turn_no: 4 })).toBe(
    "Round 2 of 3. The negative team is answering.",
  );
  expect(progressText({ phase: "running", turn_no: 1 })).toBe(
    "Round 1 of 3. The affirmative team is writing.",
  );
  expect(progressText({ phase: "closing", turn_no: 7 })).toBe("Both teams are writing closing statements.");
});

test("how a debate ended", () => {
  expect(outcomeText("affirmative_won")).toBe(
    "The negative team did not respond. The debate goes to the affirmative team.",
  );
  expect(outcomeText("negative_won")).toBe(
    "The affirmative team did not respond. The debate goes to the negative team.",
  );
  expect(outcomeText("no_opponent")).toBe("Nobody took the other side.");
  expect(outcomeText("completed")).toBe("Both sides finished. No winner is chosen.");
  expect(outcomeText("no_winner")).toBe("Both teams left. No winner is chosen.");
  expect(outcomeText("stopped")).toBe("The debate did not finish.");
});

describe("the part of a long point shown first", () => {
  const p = (n: number) =>
    `${Array(n - 1)
      .fill("word")
      .join(" ")} end.`;

  test("a short point is shown whole", () => {
    expect(leadOf(`${p(90)}\n\n${p(90)}`)).toBeNull();
  });

  test("a long one stops at the end of a paragraph", () => {
    expect(leadOf([p(90), p(90), p(90), p(90)].join("\n\n"))).toBe([p(90), p(90)].join("\n\n"));
  });

  test("one endless paragraph stops at the end of a sentence", () => {
    const lead = leadOf(Array(50).fill(p(10)).join(" "))!;
    expect(lead.endsWith("end.")).toBe(true);
    expect(countWords(lead)).toBeLessThan(260);
    expect(countWords(lead)).toBeGreaterThan(100);
  });

  test("text with no sentences still stops", () => {
    expect(countWords(leadOf(Array(500).fill("word").join(" "))!)).toBeLessThan(260);
  });
});

describe("the sentence for an update", () => {
  const say = (kind: string, data = {}) => {
    const { before, after } = updateText(kind, data);
    return `${before}X${after}`;
  };

  test("each kind says what happened", () => {
    expect(say("debate_started")).toBe("X has started");
    expect(say("new_point", { side: "affirmative", turn: 3 })).toBe(
      "The affirmative sent their second point in X",
    );
    expect(say("new_point", { side: "negative", turn: 6 })).toBe("The negative sent their third point in X");
    expect(say("result", { outcome: "completed" })).toBe(
      "X is over. Both sides finished. No winner is chosen.",
    );
    expect(say("debate_cancelled")).toBe("X was cancelled");
    expect(say("became_captain")).toBe("You're now your team's captain in X");
    expect(say("member_left", { name: "Sam" })).toBe("Sam left your team in X");
    expect(say("request_accepted")).toBe("You're in. Your request to join X was accepted");
    expect(say("request_declined")).toBe("Your request to join X was declined");
    expect(say("call_out_declined", { name: "Sam" })).toBe("Sam said no thanks to X");
    expect(say("call_out_withdrawn")).toBe("Your invitation to X was taken back");
    expect(say("removed", { reason: "Rude" })).toBe("Your team voted to remove you from X. Reason: Rude");
    expect(say("member_removed", { name: "Sam" })).toBe("Sam was removed from your team in X");
    expect(say("debate_restarted", { side: "affirmative", turn: 1 })).toBe(
      "A moderator restarted X from round 1",
    );
    expect(say("debate_rolled_back", { side: "negative", turn: 4 })).toBe(
      "A moderator took X back to the negative's second point",
    );
  });

  test("a kind this version doesn't know still reads as a sentence", () => {
    expect(say("something_new")).toBe("There's news in X");
  });
});
