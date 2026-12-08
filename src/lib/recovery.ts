export const RESET_SENT_MESSAGE =
  "If there's an account for that email, we've sent a link to reset your password. It works for one hour.";

export const EXPIRED_MESSAGE = "That reset link has expired or was already used. Ask for a new one.";

/** How long after opening a reset link you have to choose the new password. */
const RECOVERY_WINDOW_SECONDS = 15 * 60;

// Supabase types amr as either entries or bare method names; bare names have no time, so never count.
type Claims = { amr?: (string | { method: string; timestamp: number })[] } | null | undefined;

/**
 * Did this session just come from an emailed link? Supabase marks a reset-link session's sign-in method
 * as "otp" (a password sign-in is "password"), so a borrowed, already-signed-in browser can't use the
 * reset page to take the account over without knowing the password.
 */
export function isRecoverySession(claims: Claims, nowSec = Math.floor(Date.now() / 1000)): boolean {
  return (claims?.amr ?? []).some(
    (a) =>
      typeof a !== "string" &&
      a.method === "otp" &&
      nowSec - a.timestamp >= 0 &&
      nowSec - a.timestamp <= RECOVERY_WINDOW_SECONDS,
  );
}
