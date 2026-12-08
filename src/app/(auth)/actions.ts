"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { resetErrorMessage, signInErrorMessage, signUpErrorMessage } from "@/lib/auth-errors";
import { leakedPasswordError } from "@/lib/pwned";
import { EXPIRED_MESSAGE, isRecoverySession } from "@/lib/recovery";
import { safeNext } from "@/lib/safe-next";
import { siteUrl } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import {
  firstIssue,
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "@/lib/validation";

export type AuthState = { error?: string; checkEmail?: string } | undefined;

export async function signUp(_: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { email, password, username, displayName, timezone } = parsed.data;

  const leaked = await leakedPasswordError(password);
  if (leaked) return { error: leaked };

  const supabase = await createClient();
  const { data: available } = await supabase.rpc("username_available", { name: username });
  if (available === false) return { error: "That username is taken." };

  const next = safeNext(formData.get("next"));
  // OneJoy's own address, never one taken from request headers, which a caller can forge.
  const confirm = new URL("/auth/confirm", siteUrl());
  confirm.searchParams.set("next", next);
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { username, display_name: displayName, timezone }, emailRedirectTo: confirm.toString() },
  });
  if (error) {
    // The page shows friendly copy, so keep the real reason in the server logs (no email or password).
    console.error("sign-up failed:", error.code ?? error.status, error.message);
    return { error: signUpErrorMessage(error) };
  }
  // With "Confirm email" on, Supabase creates the account but gives no session until the link is opened.
  if (!data.session) return { checkEmail: email };
  redirect(next);
}

export async function signIn(_: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: signInErrorMessage(error) };
  redirect(safeNext(formData.get("next")));
}

/**
 * Emails a reset link. Always gives the same answer, so the page can't be used to find out who has an
 * account; Supabase's errors (rate limits, the demo account) only go to the server logs.
 */
export async function requestPasswordReset(_: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = forgotPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const email = parsed.data.email.toLowerCase();
  const supabase = await createClient();
  // Sent after the reply, so a known account (which waits on the email) answers as fast as an unknown one.
  after(async () => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: new URL("/auth/confirm?next=/reset-password", siteUrl()).toString(),
    });
    if (error) console.error("reset request failed:", error.code ?? error.status, error.message);
  });
  return { checkEmail: email };
}

/**
 * Sets a new password, but only for a session that came from the reset link (checked again here, not
 * just on the page). Then signs out every other device, in case someone else was in the account.
 */
export async function resetPassword(_: AuthState, formData: FormData): Promise<AuthState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const { data: user } = data?.claims ? await supabase.auth.getUser() : { data: null };
  if (!isRecoverySession(data?.claims, user?.user?.recovery_sent_at)) return { error: EXPIRED_MESSAGE };

  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { password } = parsed.data;
  const leaked = await leakedPasswordError(password);
  if (leaked) return { error: leaked };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    console.error("password reset failed:", error.code ?? error.status, error.message);
    return { error: resetErrorMessage(error) };
  }
  await supabase.auth.signOut({ scope: "others" });
  redirect("/today");
}

export async function signInDemo(): Promise<AuthState> {
  const email = process.env.DEMO_EMAIL;
  const password = process.env.DEMO_PASSWORD;
  if (!email || !password) return { error: "The demo isn't set up yet." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "The demo isn't available right now." };
  redirect("/today");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
