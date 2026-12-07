"use server";

import { type ActionResult, runAction } from "@/lib/actions";
import { parseReading } from "@/lib/reading";
import {
  commentSchema,
  firstIssue,
  generalPostSchema,
  readingEditSchema,
  readingPostSchema,
  readingSchema,
} from "@/lib/validation";
import { prepareQuotedBody } from "@/lib/youversion";

// ---------- reading ----------
export async function checkInAction(): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("check_in"));
}

export async function undoCheckInAction(): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("undo_check_in"));
}

type Supabase = Parameters<Parameters<typeof runAction>[0]>[0];

/**
 * Counts today (check_in does nothing if you already have), saves what you read on today's check-in,
 * and ticks it on Your Bible when it names chapters ("John 10", "Romans 3-4"). Anything else, like
 * another book, is saved as written and ticks nothing.
 */
async function saveReading(sb: Supabase, reading: string) {
  const checkIn = await sb.rpc("check_in");
  if (checkIn.error) return checkIn;
  const saved = await sb.rpc("set_todays_reading", { reading });
  if (saved.error) return saved;
  const parsed = parseReading(reading);
  if (!parsed) return saved;
  return sb.rpc("set_chapters_read", { book: parsed.book, chapters: parsed.chapters, is_read: true });
}

/** Log Read's box: save what you read today without sharing anything. */
export async function logReadingAction(reading: string): Promise<ActionResult> {
  const parsed = readingSchema.safeParse(reading);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  return runAction((sb) => saveReading(sb, parsed.data));
}

export async function createReadingPostAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const parsed = readingPostSchema.safeParse({
    body: form.get("body") ?? "",
    readRef: form.get("readRef") ?? "",
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  // Any mix of streams: "global" and group ids.
  const destinations = form.getAll("destination").map(String);
  if (destinations.length === 0) return { error: "Pick where to share it." };
  const toGlobal = destinations.includes("global");
  const groupIds = destinations.filter((d) => d !== "global");
  const { body, readRef } = parsed.data;
  // Check @ quotes before anything is saved, so a bad one leaves today untouched.
  const prepared = await prepareQuotedBody(body);
  if ("error" in prepared) return prepared;
  return runAction(async (sb) => {
    // Sharing what you read also logs today and saves the reading.
    const saved = await saveReading(sb, readRef);
    if (saved.error) return saved;
    return sb.rpc("create_reading_post", {
      group_ids: groupIds,
      to_global: toGlobal,
      body: prepared.body,
      read_ref: readRef,
    });
  });
}

export async function createGeneralPostAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const parsed = generalPostSchema.safeParse({
    title: form.get("title") ?? undefined,
    body: form.get("body") ?? "",
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const groupId = String(form.get("groupId") ?? "");
  const prepared = await prepareQuotedBody(parsed.data.body);
  if ("error" in prepared) return prepared;
  return runAction((sb) =>
    sb.rpc("create_general_post", {
      group_id: groupId,
      title: parsed.data.title ?? "",
      body: prepared.body,
    }),
  );
}

// ---------- posts ----------
export async function toggleReactionAction(postId: string): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("toggle_reaction", { post_id: postId }));
}

export async function editPostAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const id = String(form.get("id"));
  const kind = String(form.get("kind"));
  if (kind === "general") {
    const parsed = generalPostSchema.safeParse({
      title: form.get("title") ?? undefined,
      body: form.get("body") ?? "",
    });
    if (!parsed.success) return { error: firstIssue(parsed.error) };
    const prepared = await prepareQuotedBody(parsed.data.body);
    if ("error" in prepared) return prepared;
    return runAction((sb) =>
      sb.rpc("edit_post", {
        id,
        title: parsed.data.title ?? "",
        body: prepared.body,
      }),
    );
  }
  const parsed = readingEditSchema.safeParse({ body: form.get("body") ?? "" });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const prepared = await prepareQuotedBody(parsed.data.body);
  if ("error" in prepared) return prepared;
  return runAction((sb) => sb.rpc("edit_post", { id, title: "", body: prepared.body }));
}

export async function deletePostAction(id: string): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("delete_post", { id }));
}

// ---------- comments ----------
export async function addCommentAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const parsed = commentSchema.safeParse({ body: form.get("body") ?? "" });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  return runAction((sb) =>
    sb.rpc("add_comment", { post_id: String(form.get("postId")), body: parsed.data.body }),
  );
}

export async function editCommentAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const parsed = commentSchema.safeParse({ body: form.get("body") ?? "" });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  return runAction((sb) => sb.rpc("edit_comment", { id: String(form.get("id")), body: parsed.data.body }));
}

export async function deleteCommentAction(id: string): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("delete_comment", { id }));
}

// ---------- safety ----------
export async function reportAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const reason = String(form.get("reason") ?? "");
  if (!["spam", "harassment", "inappropriate", "other"].includes(reason)) {
    return { error: "Choose a reason." };
  }
  const note = String(form.get("note") ?? "").slice(0, 500);
  const postId = form.get("postId") ? String(form.get("postId")) : null;
  const commentId = form.get("commentId") ? String(form.get("commentId")) : null;
  return runAction((sb) =>
    sb.rpc("report_content", {
      post_id: postId as string,
      comment_id: commentId as string,
      reason,
      note,
    }),
  );
}

export async function blockUserAction(userId: string): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("block_user", { uid: userId }));
}

export async function unblockUserAction(userId: string): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("unblock_user", { uid: userId }));
}

export async function acknowledgeNoticeAction(id: string): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("acknowledge_notice", { id }));
}
