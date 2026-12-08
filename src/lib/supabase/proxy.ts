import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { e2eThrowEnabled } from "@/lib/site";

// /auth/confirm is where the emailed confirmation link lands, before the person has a session.
const PUBLIC_PATHS = [
  "/",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  // Signed out, it says the link expired; the page itself checks the session came from a reset link.
  "/reset-password",
  "/privacy",
  "/terms",
  "/auth/confirm",
  // Crawlers and link previews fetch these signed out.
  "/robots.txt",
  "/sitemap.xml",
  "/opengraph-image",
  "/twitter-image",
  // A page that crashes on purpose, for the error-page e2e test only.
  ...(e2eThrowEnabled() ? ["/e2e-throw"] : []),
];
// /forgot-password stays reachable signed in: someone who thinks their account was used can reset it.
const AUTH_PAGES = ["/", "/sign-in", "/sign-up"];

/** Refreshes the Supabase session cookie and does optimistic auth redirects. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list) {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const path = request.nextUrl.pathname;

  const redirectTo = (to: string) => {
    const url = request.nextUrl.clone();
    url.pathname = to;
    url.search = to === "/sign-in" ? `?next=${encodeURIComponent(path)}` : "";
    const r = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };

  if (!signedIn && !PUBLIC_PATHS.includes(path)) return redirectTo("/sign-in");
  if (signedIn && AUTH_PAGES.includes(path)) return redirectTo("/today");
  return response;
}
