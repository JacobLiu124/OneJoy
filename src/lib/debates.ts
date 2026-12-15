import { countWords } from "./words";

/** Wording and turn order for debates. Turns 1 to 6 are points; 7 is both closing statements. */
export type Side = "affirmative" | "negative";

export const CLOSING_TURN = 7;
export const SIDES: Side[] = ["affirmative", "negative"];
export const SIDE_LABEL: Record<Side, string> = { affirmative: "Affirmative", negative: "Negative" };
export const otherSide = (side: Side): Side => (side === "affirmative" ? "negative" : "affirmative");

export const LIMITS = {
  statement: 150, // characters
  background: 150, // words, as are the rest
  point: 500,
  comment: 100,
  reason: 300, // characters
};

export const sideToMove = (turnNo: number): Side => (turnNo % 2 === 1 ? "affirmative" : "negative");
export const roundOf = (turnNo: number): number => Math.ceil(turnNo / 2);
export const turnName = (turnNo: number): string =>
  turnNo === CLOSING_TURN
    ? "Closing statements"
    : `${SIDE_LABEL[sideToMove(turnNo)]}, round ${roundOf(turnNo)}`;

/** "Round 2 of 3. The negative team is answering." */
export function progressText({ phase, turn_no }: { phase: string; turn_no: number | null }): string {
  if (phase === "closing" || !turn_no) return "Both teams are writing closing statements.";
  const doing = turn_no === 1 ? "writing" : "answering";
  return `Round ${roundOf(turn_no)} of 3. The ${sideToMove(turn_no)} team is ${doing}.`;
}

export function timeLeft(deadline: string, now: Date): string {
  const ms = Date.parse(deadline) - now.getTime();
  if (ms <= 0) return "Time's up";
  const minutes = Math.floor(ms / 60_000);
  if (minutes === 0) return "Less than a minute left";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h}h`, m && `${m}m`, "left"].filter(Boolean).join(" ");
}

/** How much of a turn has gone, from 0 to 1. */
export function turnShare(deadline: string, turnHours: number, now: Date): number {
  const left = (Date.parse(deadline) - now.getTime()) / (turnHours * 3_600_000);
  return Math.min(1, Math.max(0, 1 - left));
}

export function outcomeText(outcome: string): string {
  switch (outcome) {
    case "affirmative_won":
      return "The negative team did not respond. The debate goes to the affirmative team.";
    case "negative_won":
      return "The affirmative team did not respond. The debate goes to the negative team.";
    case "no_opponent":
      return "Nobody took the other side.";
    case "no_winner":
      return "Both teams left. No winner is chosen.";
    case "stopped":
      return "The debate did not finish.";
    default:
      return "Both sides finished. No winner is chosen.";
  }
}

/** How far a timezone is ahead of UTC at a moment, in milliseconds. */
function offsetAt(ms: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(ms));
  const p = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return (
    Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`) - Math.floor(ms / 60_000) * 60_000
  );
}

/** A date and time typed in someone's own timezone ("2026-12-17T18:00") as a UTC moment, or null. */
export function zonedToUtc(local: string, timeZone: string): string | null {
  const wall = Date.parse(`${local}Z`);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local) || Number.isNaN(wall)) return null;
  try {
    // The offset depends on the moment we're looking for, so guess, then correct once.
    const guess = wall - offsetAt(wall, timeZone);
    return new Date(wall - offsetAt(guess, timeZone)).toISOString();
  } catch {
    return null;
  }
}

/** A moment as the value of a date and time field, in someone's own timezone. */
export function utcToZoned(ms: number, timeZone: string): string {
  let offset = 0;
  try {
    offset = offsetAt(ms, timeZone);
  } catch {
    // An unknown timezone falls back to UTC, as elsewhere.
  }
  return new Date(ms + offset).toISOString().slice(0, 16);
}

// A long point opens with about this much of it, so the other side's answer is never far away.
const LEAD_WORDS = 170;
const LONG_PARAGRAPH = 240;

/** The opening of a long point, cut at the end of a paragraph or sentence. Null when it's short enough whole. */
export function leadOf(body: string): string | null {
  if (countWords(body) <= LONG_PARAGRAPH) return null;
  const take = (parts: string[], joiner: string) => {
    const taken: string[] = [];
    while (taken.length < parts.length && countWords(taken.join(" ")) < LEAD_WORDS) {
      taken.push(parts[taken.length]);
    }
    return taken.join(joiner);
  };
  for (const [parts, joiner] of [
    [body.split(/\n\s*\n/), "\n\n"],
    [body.split(/(?<=[.!?])\s+/), " "],
  ] as const) {
    const lead = take([...parts], joiner);
    if (countWords(lead) <= LONG_PARAGRAPH) return lead;
  }
  return `${body.trim().split(/\s+/).slice(0, LEAD_WORDS).join(" ")}…`;
}

export type UpdateData = { side?: Side; turn?: number; name?: string; outcome?: string; reason?: string };

const NTH = ["", "first", "second", "third"];

/** What an update says, either side of the debate's name. */
export function updateText(kind: string, data: UpdateData): { before: string; after: string } {
  const name = data.name ?? "Someone";
  switch (kind) {
    case "debate_started":
      return { before: "", after: " has started" };
    case "new_point":
      return {
        before: `The ${data.side ?? "other side"} sent their ${NTH[roundOf(data.turn ?? 1)]} point in `,
        after: "",
      };
    case "result":
      return { before: "", after: ` is over. ${outcomeText(data.outcome ?? "completed")}` };
    case "debate_cancelled":
      return { before: "", after: " was cancelled" };
    case "became_captain":
      return { before: "You're now your team's captain in ", after: "" };
    case "member_left":
      return { before: `${name} left your team in `, after: "" };
    case "request_accepted":
      return { before: "You're in. Your request to join ", after: " was accepted" };
    case "request_declined":
      return { before: "Your request to join ", after: " was declined" };
    case "call_out_declined":
      return { before: `${name} said no thanks to `, after: "" };
    case "call_out_withdrawn":
      return { before: "Your invitation to ", after: " was taken back" };
    case "removed":
      return { before: "Your team voted to remove you from ", after: `. Reason: ${data.reason ?? ""}` };
    case "member_removed":
      return { before: `${name} was removed from your team in `, after: "" };
    case "debate_restarted":
      return { before: "A moderator restarted ", after: " from round 1" };
    case "debate_rolled_back":
      return {
        before: "A moderator took ",
        after: ` back to the ${data.side ?? "affirmative"}'s ${NTH[roundOf(data.turn ?? 1)]} point`,
      };
    case "debate_taken_down": // it comes without the debate's name
      return { before: "A moderator took down ", after: " you were in" };
    default:
      return { before: "There's news in ", after: "" };
  }
}
