type Env = Record<string, string | undefined>;

/**
 * OneJoy's own address, for links that leave the site (emails, share cards, the sitemap). Never taken
 * from request headers: a forged Host or Origin header would otherwise end up in a password-reset email.
 */
export function siteUrl(env: Env = process.env): string {
  return (
    origin(env.NEXT_PUBLIC_SITE_URL) ?? origin(env.VERCEL_PROJECT_PRODUCTION_URL) ?? "http://localhost:3000"
  );
}

/** An http(s) origin from a setting, adding https:// if it was left off; undefined if it isn't one. */
function origin(value: string | undefined): string | undefined {
  const v = value?.trim();
  if (!v) return undefined;
  try {
    const url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    return url.hostname.includes(".") || url.hostname === "localhost" ? url.origin : undefined;
  } catch {
    return undefined;
  }
}

/** /e2e-throw crashes on purpose for the error-page test. Never on in production, whatever is set. */
export function e2eThrowEnabled(env: Env = process.env): boolean {
  return env.E2E_THROW === "1" && env.NODE_ENV !== "production";
}

/** Where privacy and legal requests go. Shown on the terms and privacy pages. */
export const CONTACT_EMAIL = "onejoybible@gmail.com";
