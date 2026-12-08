import { beforeEach, expect, test, vi } from "vitest";

// The reply to "forgot password" must not wait for the email to send: a known account takes longer
// (SMTP) than an unknown one, and that difference would reveal who has an account.
const later: (() => unknown)[] = [];
const resetPasswordForEmail = vi.fn(() => new Promise(() => {})); // never settles, like a slow SMTP send

vi.mock("next/server", () => ({ after: (fn: () => unknown) => later.push(fn) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { resetPasswordForEmail } }),
}));

beforeEach(() => {
  later.length = 0;
  resetPasswordForEmail.mockClear();
});

test("answers at once and sends the email after the response", async () => {
  const { requestPasswordReset } = await import("@/app/(auth)/actions");
  const form = new FormData();
  form.set("email", "  Someone@Example.com ");
  const reply = await Promise.race([
    requestPasswordReset(undefined, form),
    new Promise((r) => setTimeout(() => r("timed out"), 200)),
  ]);
  expect(reply).toEqual({ checkEmail: "someone@example.com" });
  expect(later).toHaveLength(1);
  void later[0](); // the send never settles here; it only has to start
  expect(resetPasswordForEmail).toHaveBeenCalledWith("someone@example.com", expect.anything());
});
