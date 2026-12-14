import "server-only";
import { cache } from "react";
import type { Side, UpdateData } from "@/lib/debates";
import { createClient } from "@/lib/supabase/server";

// The generated view types make every column nullable; these say which ones really are.
export type Debate = {
  id: string;
  statement: string;
  background: string | null;
  owner_id: string | null;
  owner_name: string | null;
  owner_side: Side;
  team_size: number;
  starts_at: string;
  turn_hours: number;
  is_private: boolean;
  is_hidden: boolean;
  phase: "upcoming" | "running" | "closing" | "closed";
  turn_no: number | null;
  deadline: string | null;
  outcome: string | null;
  declined_count: number;
  closed_at: string | null;
  affirmative_count: number;
  negative_count: number;
  my_side: Side | null;
  my_role: "captain" | "member" | null;
  i_left: boolean;
  i_was_removed: boolean;
  /** A site admin, for any debate they can open. */
  i_can_moderate: boolean;
  /** Hidden, and open to this admin only until its report is dealt with. */
  only_by_report: boolean;
};
/** An open vote in this person's team about removing one of them. Never shown to the one it's about. */
export type RemovalVote = {
  id: string;
  target_id: string;
  target_name: string;
  started_name: string;
  reason: string;
  i_started: boolean;
  my_ballot: boolean | null;
  voters: number;
  yes_count: number;
};
export type FormerPerson = Pick<Person, "user_id" | "display_name" | "side">;
export type Person = {
  debate_id: string;
  user_id: string;
  username: string;
  display_name: string;
  side: Side;
  role: "captain" | "member";
};
export type DebateRequest = {
  id: string;
  debate_id: string;
  user_id: string;
  username: string;
  display_name: string;
  side: Side;
  kind: "join" | "call_out" | "invite";
  as_captain: boolean;
  reason: string | null;
  is_mine: boolean;
  i_answer_for_side: boolean;
};
export type Point = {
  id: string;
  side: Side;
  turn_no: number;
  body: string;
  author_id: string | null;
  author_name: string;
  author_username: string | null;
  approved_name: string | null;
  sent_at: string;
  is_taken_down: boolean;
};
export type Draft = {
  turn_no: number;
  body: string;
  version: number;
  ready_by: string | null;
  ready_name: string | null;
  locked_by: string | null;
  locked_name: string | null;
  updated_by: string | null;
  updated_name: string | null;
  updated_at: string;
};
export type DraftVersion = { id: string; body: string; saved_name: string; saved_at: string };
export type DebateComment = {
  id: string;
  debate_id: string;
  point_id: string;
  body: string | null;
  deleted: boolean;
  author_id: string | null;
  author_name: string;
  author_username: string | null;
  created_at: string;
};
export type Task = {
  kind: "your_turn" | "approve_draft" | "invited" | "join_request" | "removal_vote" | "review_reports";
  debate_id: string;
  statement: string;
  request_id: string | null;
  due_at: string;
  side: Side;
  as_captain: boolean;
  name: string | null;
  reason: string | null;
};
export type Update = {
  id: string;
  kind: string;
  debate_id: string | null;
  statement: string | null;
  data: UpdateData;
  message: string | null;
  created_at: string;
  read_at: string | null;
};

export type Inbox = { tasks: Task[]; updates: Update[]; unread: number; readAt: string };

/** Whether this person can see debates and the Inbox: the switch is on, or they're on the test list. */
export const debatesEnabled = cache(async (): Promise<boolean> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("i_can_use_debates");
  return data === true;
});

/** Probation or a ban from debates, if this person has one. A ban has no end. */
export const getPenalty = cache(async (): Promise<{ until: string | null } | null> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_debate_penalty");
  return data?.[0] ?? null;
});

export const TABS = ["open", "running", "closed", "mine"] as const;
export type Tab = (typeof TABS)[number];
export type ListedDebate = Debate & { people: Person[]; requests: DebateRequest[] };

export async function listDebates(tab: Tab): Promise<ListedDebate[]> {
  const supabase = await createClient();
  const all = supabase.from("debate_list").select("*").eq("only_by_report", false).limit(50);
  const { data, error } = await {
    open: () => all.eq("phase", "upcoming").eq("is_private", false).order("starts_at"),
    running: () => all.in("phase", ["running", "closing"]).order("deadline"),
    closed: () => all.eq("phase", "closed").order("closed_at", { ascending: false }),
    mine: () => all.not("my_side", "is", null).order("created_at", { ascending: false }),
  }[tab]();
  if (error) throw error;
  const debates = data as unknown as Debate[];
  const ids = debates.map((d) => d.id);
  if (ids.length === 0) return [];
  const [people, requests] = await Promise.all([
    supabase.from("debate_people").select("*").in("debate_id", ids).order("joined_at"),
    supabase.from("debate_open_requests").select("*").in("debate_id", ids).neq("kind", "join"),
  ]);
  return debates.map((d) => ({
    ...d,
    people: (people.data as unknown as Person[]).filter((p) => p.debate_id === d.id),
    requests: (requests.data as unknown as DebateRequest[]).filter((r) => r.debate_id === d.id),
  }));
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Everything on one debate's page, or null when there's no such debate for this person. */
export async function getDebate(id: string) {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("debate_list").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const debate = data as unknown as Debate;
  const [people, requests, points, draft, comments, vote, former] = await Promise.all([
    supabase.from("debate_people").select("*").eq("debate_id", id).order("role").order("joined_at"),
    supabase.from("debate_open_requests").select("*").eq("debate_id", id).order("created_at"),
    supabase.from("debate_points_view").select("*").eq("debate_id", id).order("turn_no"),
    supabase.from("my_draft").select("*").eq("debate_id", id).maybeSingle(),
    supabase.from("debate_comments_view").select("*").eq("debate_id", id).order("created_at"),
    supabase.from("debate_open_votes").select("*").eq("debate_id", id).maybeSingle(),
    supabase.from("debate_former_people").select("user_id, display_name, side").eq("debate_id", id),
  ]);
  return {
    debate,
    people: (people.data ?? []) as unknown as Person[],
    requests: (requests.data ?? []) as unknown as DebateRequest[],
    points: (points.data ?? []) as unknown as Point[],
    draft: draft.data as unknown as Draft | null,
    comments: (comments.data ?? []) as unknown as DebateComment[],
    former: (former.data ?? []) as unknown as FormerPerson[],
    vote: vote.data as unknown as RemovalVote | null,
  };
}

const UPDATES_SHOWN = 30;

/** What needs this person, and what's happened since. `unread` is the number on the icon and the tab. */
export const getInbox = cache(async (): Promise<Inbox> => {
  // Taken first, so anything that arrives while the page is being drawn stays new.
  const readAt = new Date().toISOString();
  const empty = { tasks: [], updates: [], unread: 0, readAt };
  if (!(await debatesEnabled())) return empty;
  const supabase = await createClient();
  const [tasks, updates, unread] = await Promise.all([
    supabase.from("my_tasks").select("*").order("due_at"),
    supabase.from("my_updates").select("*").order("created_at", { ascending: false }).limit(UPDATES_SHOWN),
    supabase.from("my_updates").select("id", { count: "exact", head: true }).is("read_at", null),
  ]);
  return {
    tasks: (tasks.data ?? []) as unknown as Task[],
    updates: (updates.data ?? []) as unknown as Update[],
    unread: (tasks.data?.length ?? 0) + (unread.count ?? 0),
    readAt,
  };
});

export type DebateReport = {
  id: string;
  debate_id: string | null;
  kind: "statement" | "point" | "comment" | "person" | "removal";
  thing_id: string;
  point_id: string | null;
  comment_id: string | null;
  reporter_username: string;
  target_user_id: string | null;
  target_username: string;
  snapshot: string;
  reason: string | null;
  note: string | null;
  created_at: string;
  statement: string | null;
  phase: string | null;
  can_open: boolean;
  thing_state: "up" | "down" | "gone" | "locked" | null;
};
type Penalty = {
  user_id: string;
  username: string;
  display_name: string;
  is_ban: boolean;
  until: string | null;
  given_at: string;
};
type DebateAction = {
  id: string;
  action: string;
  actor_username: string;
  target_username: string | null;
  created_at: string;
  statement: string | null;
};
type RemovedText = { id: string; action_id: string; kind: string; side: Side; turn_no: number; body: string };
export type DebateModeration = NonNullable<Awaited<ReturnType<typeof getDebateModeration>>>;

/** What a site admin has to look at in debates, or null when debates are off for them. */
export async function getDebateModeration() {
  if (!(await debatesEnabled())) return null;
  const supabase = await createClient();
  const newest = { ascending: false };
  const [reports, penalties, log, removed, aboutMe, emails] = await Promise.all([
    supabase.from("debate_report_queue").select("*").order("created_at").limit(100),
    supabase.from("debate_penalty_list").select("*").order("given_at", newest),
    supabase.from("debate_action_log").select("*").order("created_at", newest).limit(50),
    supabase.from("debate_removed_text").select("*").order("turn_no"),
    supabase.rpc("debate_reports_for_others"),
    supabase.rpc("reminder_health").single(),
  ]);
  const failed =
    reports.error ?? penalties.error ?? log.error ?? removed.error ?? aboutMe.error ?? emails.error;
  if (failed) throw failed;
  return {
    reports: reports.data as unknown as DebateReport[],
    penalties: penalties.data as unknown as Penalty[],
    log: log.data as unknown as DebateAction[],
    removed: removed.data as unknown as RemovedText[],
    aboutMe: aboutMe.data ?? 0,
    emails: emails.data!,
  };
}
