// Emails people whose debate turn has 3 hours left. The database's timer calls this each minute while someone
// is due. It ignores what the caller sends and only takes what the database says is due, so it's safe for
// anyone to call. Setting it up: docs/launch/debates-switch.md.
import nodemailer from "npm:nodemailer@10.6.3";
import { type Reminder, reminderEmail } from "./email.ts";
import { sendAll } from "./send.ts";

const env = (name: string) => Deno.env.get(name)?.trim() || undefined;

const host = env("SMTP_HOST") ?? "smtp.gmail.com";
// Supabase doesn't let functions use 25 or 587.
const port = Number(env("SMTP_PORT") ?? 465);
const user = env("GMAIL_USER");
// Google shows app passwords with spaces in them.
const pass = env("GMAIL_APP_PASSWORD")?.replaceAll(" ", "");
const siteUrl = (env("SITE_URL") ?? "https://onejoybible.vercel.app").replace(/\/+$/, "");
// Only the local test inbox takes email without a password.
const isSetUp = Boolean(user && (pass || env("SMTP_HOST")));

/** Runs a database function as the server. */
async function database<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const key = JSON.parse(env("SUPABASE_SECRET_KEYS") ?? "{}").default ?? env("SUPABASE_SERVICE_ROLE_KEY");
  const reply = await fetch(`${env("SUPABASE_URL")}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  const text = await reply.text();
  if (!reply.ok) throw new Error(`${name}: ${reply.status} ${text.slice(0, 200)}`);
  return (text ? JSON.parse(text) : null) as T;
}

Deno.serve(async () => {
  if (!isSetUp) {
    console.error("GMAIL_USER and GMAIL_APP_PASSWORD aren't set, so no reminders were sent.");
    return Response.json({ ok: false }, { status: 500 });
  }
  try {
    const due = await database<Reminder[]>("claim_debate_reminders");
    if (due.length > 0) {
      const gmail = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: pass ? { user, pass } : undefined,
        pool: true,
        maxConnections: 1,
        // Ten that all time out still finish inside the 150 seconds a function gets.
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 12_000,
      });
      const { sent, failed } = await sendAll(
        due,
        async (reminder) => {
          const { subject, html, text } = reminderEmail(reminder, siteUrl);
          await gmail.sendMail({
            from: { name: "OneJoy", address: user! },
            to: reminder.email,
            subject,
            html,
            text,
          });
        },
        (id, error) => database("finish_debate_reminder", { id, error }),
      );
      gmail.close();
      console.log(`reminders: ${sent} sent, ${failed} failed`);
    }
    return Response.json({ ok: true });
  } catch (fault) {
    console.error(fault instanceof Error ? fault.message : fault);
    return Response.json({ ok: false }, { status: 500 });
  }
});
