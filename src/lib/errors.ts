const MESSAGES = {
  not_checked_in: "Log today's read first.",
  not_today: "You can only post about today's reading.",
  no_reading_today: "There's no reading scheduled for today.",
  muted: "You've been muted here for now.",
  banned: "You've been banned from this space.",
  slow_mode: "You're new here, so posting is limited for your first 48 hours. Try again in a little while.",
  demo_read_only: "The demo is read-only. Sign up to join in!",
  global_reading_only: "The global thread is only for reflections on today's reading.",
  not_member: "Join this group first.",
  forbidden: "You don't have permission to do that.",
  owner_must_transfer: "Hand ownership to another member before leaving.",
  invalid_invite: "This invite link has expired or been revoked.",
  no_destination: "Choose at least one group or the global thread.",
  invalid_duration: "Mutes last 1 or 7 days.",
  invalid_goal: "Pick a weekly goal between 1 and 7.",
  no_reference: "Add what you read, like Psalm 23.",
  reference_too_long: "Keep what you read to 60 characters, like John 5 or Psalm 23.",
  username_cooldown: "You can change your username once every 30 days.",
  username_taken: "That username is taken.",
  invalid_username: "Use 3 to 24 letters, numbers or underscores.",
  unknown_book: "That book isn't one of the 66.",
  invalid_chapter: "That chapter isn't in this book.",
  invalid_denomination: "Pick a denomination from the list.",
  denomination_too_long: "Keep the denomination's name under 80 characters.",
  request_not_found: "That request has already been reviewed.",
  global_once_a_day: "You've already shared to the Global thread today.",
  debates_off: "Debates aren't open yet.",
  debate_not_found: "That debate isn't available.",
  debate_started: "That debate has already started.",
  statement_required: "Add a statement people can be for or against.",
  statement_too_long: "Keep the statement to 150 characters.",
  too_many_words: "That's over the word limit. Trim it a little.",
  too_many_characters: "That's too long. Trim it a little.",
  invalid_side: "Choose the affirmative or the negative side.",
  invalid_team_size: "Teams are 1 to 4 people a side.",
  invalid_turn: "Turns last 12 or 24 hours.",
  invalid_start: "Pick a start between 1 and 7 days from now.",
  hidden_needs_private: "Only invite-only debates can be hidden.",
  too_many_debates: "That's three unfinished debates already, which is the most at one time.",
  cannot_invite: "We couldn't invite that person. Check the username, or choose someone else.",
  captain_reserved: "That captain spot is already taken or waiting for an answer.",
  side_full: "That side is full.",
  debate_probation: "You're on probation from debates for now, so you can only read them.",
  debate_ban: "You're banned from debates, so you can only read them.",
  already_banned: "They're already banned from debates.",
  debate_over: "That debate is already over.",
  debate_not_over: "That debate is still going. Close it first.",
  side_empty: "One side has nobody left, so there's nobody to carry on. You can close the debate instead.",
  already_removed: "That's already been taken down.",
  note_required: "Say what they did.",
  already_reported: "You've already reported that. A moderator will take a look.",
  report_handled: "Another moderator has already dealt with that.",
  no_such_person: "They've deleted their account, so there's nobody to penalise.",
  already_on_probation: "They're already on probation for this.",
  vote_open: "Your team is already voting on someone.",
  vote_failed: "Your team just voted on that. You can ask again next turn.",
  vote_over: "That vote is over.",
  already_voted: "You've already voted.",
  reason_required: "Give a reason.",
  reason_too_long: "Keep it to 300 characters.",
  already_in: "You're already in this debate.",
  already_asked: "That's already waiting for an answer.",
  cannot_join: "You can't join that side.",
  invite_only: "This debate is for invited people only.",
  request_gone: "That request is no longer open.",
  they_cannot_join: "They can't join debates right now.",
  they_have_too_many: "They're already in three unfinished debates.",
  would_drop_call_out: "That's the last seat, and someone you invited hasn't answered yet.",
  not_your_turn: "It's the other side's turn.",
  turn_over: "Time's up for this turn.",
  draft_locked: "A teammate is writing right now.",
  draft_changed: "A teammate changed the draft. Read the new version first.",
  draft_empty: "Write something first.",
  needs_approval: "A teammate needs to approve it first.",
  comments_closed: "Comments aren't open right now.",
  comment_required: "Write something first.",
  one_comment: "You've already commented on this point.",
} as const;

export type ErrorCode = keyof typeof MESSAGES;
export const ERROR_CODES = Object.keys(MESSAGES) as ErrorCode[];
const GENERIC = "Something went wrong. Please try again.";

/**
 * Maps a Supabase/Postgres error (raised as `raise exception '<code>'`) to friendly copy.
 * Anything unplanned is logged for the server logs before the user sees the generic message.
 */
export function friendlyError(error: unknown): string {
  const message =
    typeof error === "object" && error !== null && "message" in error
      ? String((error as { message: unknown }).message)
      : "";
  const code = message.trim() as ErrorCode;
  if (Object.hasOwn(MESSAGES, code)) return MESSAGES[code];
  console.error("Unexpected action error:", error);
  return GENERIC;
}
