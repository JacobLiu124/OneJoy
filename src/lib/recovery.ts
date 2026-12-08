export const RESET_SENT_MESSAGE =
  "If there's an account for that email, we've sent a link to reset your password. It works for one hour.";

export const EXPIRED_MESSAGE = "That reset link has expired or was already used. Ask for a new one.";

/** How long after opening a reset link you have to choose the new password. */
const RECOVERY_WINDOW_SECONDS = 15 * 60;
/** Reset links last an hour. */
const LINK_LIFETIME_SECONDS = 60 * 60;
/** Our server's clock may be a little behind Supabase's. */
const CLOCK_SKEW_SECONDS = 60;

// Supabase types amr as either entries or bare method names; bare names have no time, so never count.
type Claims = { amr?: (string | { method: string; timestamp: number })[] } | null | undefined;

/**
 * Did this session come from a password-reset link? Supabase marks any emailed-link sign-in as "otp"
 * (a password sign-in is "password"), so this also needs a reset to have been asked for
 * (`recovery_sent_at`, from getUser()) before that sign-in. That rules out a borrowed signed-in browser,
 * and a fresh sign-up confirmation, being used to set a password without knowing the old one.
 */
export function isRecoverySession(
  claims: Claims,
  recoverySentAt: string | null | undefined,
  nowSec = Math.floor(Date.now() / 1000),
): boolean {
  if (!recoverySentAt) return false;
  const sentSec = Math.floor(Date.parse(recoverySentAt) / 1000);
  if (Number.isNaN(sentSec) || nowSec - sentSec > LINK_LIFETIME_SECONDS + CLOCK_SKEW_SECONDS) return false;
  return (claims?.amr ?? []).some((a) => {
    if (typeof a === "string" || a.method !== "otp") return false;
    const age = nowSec - a.timestamp;
    return (
      age >= -CLOCK_SKEW_SECONDS &&
      age <= RECOVERY_WINDOW_SECONDS &&
      a.timestamp >= sentSec - CLOCK_SKEW_SECONDS
    );
  });
}
