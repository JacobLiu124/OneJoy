"use server";

import { redirect } from "next/navigation";
import { type ActionResult, runAction } from "@/lib/actions";
import { friendlyError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { firstIssue, readingSettingsSchema } from "@/lib/validation";

/** Settings: timezone and weekly goal. Name, bio, username and denomination live in Edit Profile. */
export async function updateReadingSettingsAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const parsed = readingSettingsSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { timezone, weeklyGoal } = parsed.data;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return { error: friendlyError({ message: "forbidden" }) };

  const { error } = await supabase.from("profiles").update({ timezone }).eq("id", uid);
  if (error) {
    return { error: error.code === "23514" ? "That timezone isn't recognised." : friendlyError(error) };
  }
  return runAction((sb) => sb.rpc("set_weekly_goal", { goal: weeklyGoal }));
}

/** Whether this person gets an email when their team is running out of time in a debate. */
export async function setDebateEmailsAction(wanted: boolean): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("set_debate_emails", { wanted }));
}

export async function deleteAccountAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return { error: friendlyError({ message: "forbidden" }) };
  const { data: profile } = await supabase.from("profiles").select("username").eq("id", uid).single();
  if (
    String(form.get("confirm") ?? "")
      .trim()
      .toLowerCase() !== profile?.username
  ) {
    return { error: "Type your username exactly to confirm." };
  }
  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { error: friendlyError(error) };
  await supabase.auth.signOut();
  redirect("/");
}
