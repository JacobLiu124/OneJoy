import { existsSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const read = (name: string) => readFileSync(`supabase/templates/${name}.html`, "utf8");

const templates = [
  {
    name: "recovery",
    link: "{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password",
  },
  {
    name: "confirmation",
    link: "{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/today",
  },
];

describe("email templates", () => {
  test("the logo file they point at exists", () => {
    expect(existsSync("public/email/onejoy-logo.png")).toBe(true);
  });

  for (const { name, link } of templates) {
    describe(name, () => {
      const html = read(name);

      test("shows the OneJoy logo from the site, with alt text", () => {
        expect(html).toMatch(/<img[^>]+src="\{\{ \.SiteURL \}\}\/email\/onejoy-logo\.png"[^>]+alt="OneJoy"/);
      });

      test("keeps its one action link, as a button and as a copyable address", () => {
        const escaped = link.replaceAll("&", "&amp;");
        const count = html.split(link).length - 1 + (html.split(escaped).length - 1);
        expect(count).toBeGreaterThanOrEqual(2);
      });

      test("is a full document that supports light and dark mail apps", () => {
        expect(html).toMatch(/^<!doctype html>/i);
        expect(html).toContain('name="color-scheme" content="light dark"');
        expect(html).toContain("prefers-color-scheme: dark");
      });

      test("uses only inline-safe layout (tables, no scripts or external CSS)", () => {
        expect(html).toContain('role="presentation"');
        expect(html).not.toMatch(/<script|<link[^>]+stylesheet/i);
      });

      test("says where to get help", () => {
        expect(html).toContain("onejoybible@gmail.com");
      });
    });
  }
});
