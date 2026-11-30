"use server";

import { refresh } from "next/cache";
import { type ActionResult, runAction } from "@/lib/actions";
import { friendlyError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { editProfileSchema, firstIssue } from "@/lib/validation";

export type EditProfileResult = (ActionResult & { pendingDenomination?: string }) | undefined;

/** Edit Profile: name and bio, then the username (30-day rule) and denomination (review rule). */
export async function editProfileAction(_: EditProfileResult, form: FormData): Promise<EditProfileResult> {
  const parsed = editProfileSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { displayName, bio, username, denomination, denominationDetail } = parsed.data;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return { error: friendlyError({ message: "forbidden" }) };

  const saved = await supabase
    .from("profiles")
    .update({ display_name: displayName, bio: bio || null })
    .eq("id", uid);
  if (saved.error) return { error: friendlyError(saved.error) };

  // change_username does nothing when the name hasn't changed.
  const renamed = await supabase.rpc("change_username", { new_name: username });
  if (renamed.error) {
    refresh();
    return { error: friendlyError(renamed.error) };
  }

  const detail = denomination === "other_protestant" ? denominationDetail : "";
  const denom = await supabase.rpc("set_denomination", { denom: denomination ?? "", detail });
  refresh();
  if (denom.error) return { error: friendlyError(denom.error) };
  return denom.data === "pending" ? { ok: true, pendingDenomination: detail } : { ok: true };
}

/** Mark or unmark chapters of one book on your shelf. */
export async function setChaptersReadAction(
  book: string,
  chapters: number[],
  isRead: boolean,
): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("set_chapters_read", { book, chapters, is_read: isRead }));
}
