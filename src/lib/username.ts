/** Usernames can change once every 30 days (the database enforces this in change_username). */
export const USERNAME_COOLDOWN_DAYS = 30;

/**
 * The day the username can next change ("21 December", in the person's timezone), or null if it can
 * change now.
 */
export function usernameLockedUntil(
  changedAt: string | null,
  timeZone: string,
  now = Date.now(),
): string | null {
  if (!changedAt) return null;
  const next = Date.parse(changedAt) + USERNAME_COOLDOWN_DAYS * 86_400_000;
  if (next <= now) return null;
  return new Date(next).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone });
}
