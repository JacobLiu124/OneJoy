"use server";

import { redirect } from "next/navigation";
import { type ActionResult, runAction } from "@/lib/actions";
import type { DraftVersion } from "@/lib/debate-queries";
import { LIMITS, type Side, otherSide, zonedToUtc } from "@/lib/debates";
import { friendlyError } from "@/lib/errors";
import { requireViewer } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { debateCommentSchema, debateSchema, firstIssue } from "@/lib/validation";
import { prepareQuotedBody } from "@/lib/youversion";

// ---------- starting ----------
export type SimilarDebate = { id: string; statement: string; phase: string };

export async function similarDebatesAction(statement: string): Promise<SimilarDebate[]> {
  if (statement.trim().length < 8) return [];
  const supabase = await createClient();
  const { data } = await supabase.rpc("similar_debates", { q: statement.slice(0, LIMITS.statement) });
  return data ?? [];
}

export async function createDebateAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const parsed = debateSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const d = parsed.data;
  const viewer = await requireViewer();
  const startsAt = zonedToUtc(d.startsAt, viewer.profile.timezone);
  if (!startsAt) return { error: "Pick when it starts." };
  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("create_debate", {
    statement: d.statement,
    background: d.background,
    owner_side: d.side,
    team_size: d.teamSize,
    starts_at: startsAt,
    turn_hours: d.turnHours,
    is_private: d.isPrivate,
    is_hidden: d.isHidden,
  });
  if (error || !id) return { error: friendlyError(error) };

  // The debate exists from here on, so a name that can't be asked is reported on its page, not here.
  const ask = [
    ...(d.callOut ? [{ username: d.callOut, side: otherSide(d.side), as_captain: true }] : []),
    ...d.teammates.map((username) => ({ username, side: d.side as Side, as_captain: false })),
  ];
  const missed: string[] = [];
  for (const who of ask) {
    const { error: refused } = await supabase.rpc("invite_to_debate", { debate_id: id, ...who });
    if (refused) missed.push(who.username);
  }
  const note = missed.length ? `?${new URLSearchParams({ missed: missed.join(",") })}` : "";
  redirect(`/debates/${id}${note}`);
}

export async function cancelDebateAction(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_debate", { id });
  if (error) return { error: friendlyError(error) };
  redirect("/debates?tab=mine");
}

// ---------- teams ----------
export async function inviteAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const username = String(form.get("username") ?? "").trim();
  if (!username) return { error: "Add a username first." };
  return runAction((sb) =>
    sb.rpc("invite_to_debate", {
      debate_id: String(form.get("debateId")),
      username,
      side: String(form.get("side")),
      as_captain: form.get("asCaptain") === "1",
    }),
  );
}

export async function requestToJoinAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction((sb) =>
    sb.rpc("request_to_join", {
      debate_id: String(form.get("debateId")),
      side: String(form.get("side")),
      reason: String(form.get("reason") ?? ""),
    }),
  );
}

/** `confirm` means accepting would give away the seat of someone called out: ask, then send `dropCallOut`. */
export async function answerRequestAction(
  requestId: string,
  accept: boolean,
  dropCallOut = false,
): Promise<{ ok?: boolean; error?: string; confirm?: boolean }> {
  let confirm = false;
  const result = await runAction(async (sb) => {
    const answer = await sb.rpc("answer_request", {
      request_id: requestId,
      accept,
      drop_call_out: dropCallOut,
    });
    confirm = answer.error?.message === "would_drop_call_out";
    return answer;
  });
  return { ...result, confirm };
}

export async function withdrawRequestAction(requestId: string): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("withdraw_request", { request_id: requestId }));
}

export async function leaveDebateAction(debateId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("leave_debate", { debate_id: debateId });
  if (error) return { error: friendlyError(error) };
  // Not back to the debate's page: someone who leaves a hidden one can no longer open it.
  redirect("/debates?tab=mine");
}

// ---------- the draft ----------
/** `conflict`: a teammate is writing, or has changed it. What was typed stays in the box. */
export type DraftResult = { version?: number; error?: string; problems?: string[]; conflict?: boolean };
type Supabase = Awaited<ReturnType<typeof createClient>>;

async function save(sb: Supabase, debateId: string, body: string, version: number): Promise<DraftResult> {
  const { data, error } = await sb.rpc("save_draft", { debate_id: debateId, body, base_version: version });
  if (!error) return { version: data };
  return { error: friendlyError(error), conflict: ["draft_locked", "draft_changed"].includes(error.message) };
}

export async function saveDraftAction(debateId: string, body: string, version: number): Promise<DraftResult> {
  return save(await createClient(), debateId, body, version);
}

/** Checks and tidies the @ quotes, then saves. An unreachable YouVersion never holds up a turn. */
async function tidyAndSave(sb: Supabase, debateId: string, body: string, version: number) {
  const prepared = await prepareQuotedBody(body, {
    maxChars: 5000,
    maxQuotes: 30,
    noun: "point",
    whenUnchecked: "allow",
  });
  if ("error" in prepared) return prepared;
  return save(sb, debateId, prepared.body, version);
}

export async function markReadyAction(debateId: string, body: string, version: number): Promise<DraftResult> {
  const saved = await tidyAndSave(await createClient(), debateId, body, version);
  if (!("version" in saved)) return saved;
  const result = await runAction((sb) =>
    sb.rpc("mark_draft_ready", { debate_id: debateId, version: saved.version! }),
  );
  return { version: saved.version, error: result?.error };
}

/** Sends the team's point. Without `body` it approves the saved version as it stands. */
export async function sendPointAction(
  debateId: string,
  version: number,
  body?: string,
): Promise<DraftResult> {
  if (body !== undefined) {
    const saved = await tidyAndSave(await createClient(), debateId, body, version);
    if (!("version" in saved)) return saved;
    version = saved.version!;
  }
  const result = await runAction((sb) => sb.rpc("send_point", { debate_id: debateId, version }));
  return { version, error: result?.error };
}

export async function draftVersionsAction(debateId: string): Promise<DraftVersion[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("my_draft_versions")
    .select("*")
    .eq("debate_id", debateId)
    .order("saved_at", { ascending: false });
  return (data ?? []) as unknown as DraftVersion[];
}

export async function releaseDraftAction(debateId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.rpc("release_draft", { debate_id: debateId });
}

// ---------- readers ----------
export async function addDebateCommentAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const parsed = debateCommentSchema.safeParse(form.get("body") ?? "");
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  return runAction((sb) =>
    sb.rpc("add_debate_comment", { debate_id: String(form.get("debateId")), body: parsed.data }),
  );
}

export async function deleteDebateCommentAction(id: string): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("delete_debate_comment", { id }));
}

// ---------- the Inbox ----------
/** Doesn't redraw the page: what was new stays marked while it's being read. */
export async function markUpdatesReadAction(seen: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_updates_read", { seen });
  return error ? { error: friendlyError(error) } : {};
}
