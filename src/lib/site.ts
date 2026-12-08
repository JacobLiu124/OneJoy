type Env = Record<string, string | undefined>;

/**
 * OneJoy's own address, for links that leave the site (emails, share cards, the sitemap). Never taken
 * from request headers: a forged Host or Origin header would otherwise end up in a password-reset email.
 */
export function siteUrl(env: Env = process.env): string {
  const explicit = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/\/+$/, "")}`;
  return "http://localhost:3000";
}

/** Where privacy and legal requests go. Shown on the terms and privacy pages. */
export const CONTACT_EMAIL = "onejoybible@gmail.com";
