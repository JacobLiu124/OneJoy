import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

// Everything behind sign-in, plus the email-link handler. Keep in step with src/app/(app).
const PRIVATE = [
  "/auth/",
  "/bible",
  "/global",
  "/groups",
  "/invite",
  "/moderation",
  "/posts",
  "/profile",
  "/settings",
  "/today",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", "/privacy", "/terms"], disallow: PRIVATE },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
