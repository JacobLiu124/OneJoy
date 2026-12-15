// Builds the "3 hours left" email. Plain TypeScript, so Vitest can test it.
// The look is supabase/templates/recovery.html; change them together.

/** One row of claim_debate_reminders(). */
export type Reminder = {
  id: string;
  email: string;
  display_name: string;
  timezone: string;
  debate_id: string;
  statement: string;
  is_hidden: boolean;
  side: string;
  is_closing: boolean;
  deadline: string;
};

export type Email = { subject: string; html: string; text: string };

const escape = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/** Keeps mail apps from turning words someone typed into a link: an invisible space after the dot. */
const unlinked = (s: string) => s.replace(/(\S)\.(?=\S)/g, "$1.​");

function knownZone(zone: string): string {
  try {
    new Intl.DateTimeFormat("en-NZ", { timeZone: zone });
    return zone;
  } catch {
    return "UTC";
  }
}

/** "9:40 pm", "Wednesday 16 December" and "Auckland", for the reader. */
function localTime(at: Date, timezone: string) {
  const timeZone = knownZone(timezone);
  const parts = new Intl.DateTimeFormat("en-NZ", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZoneName: "short",
  }).formatToParts(at);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  // Zones such as "UTC" and "Etc/GMT+12" have no city to name.
  const city = timeZone.includes("/") && !timeZone.startsWith("Etc/") && timeZone.split("/").at(-1);
  return {
    time: `${part("hour")}:${part("minute")} ${part("dayPeriod").toLowerCase()}`,
    day: `${part("weekday")} ${part("day")} ${part("month")}`,
    place: city ? city.replaceAll("_", " ") : part("timeZoneName"),
  };
}

function timeLeft(ms: number): string {
  const minutes = ms / 60_000;
  if (minutes < 60) return "Less than an hour left";
  const hours = Math.round(minutes / 60);
  return hours === 1 ? "1 hour left" : `${hours} hours left`;
}

export function reminderEmail(r: Reminder, siteUrl: string, now = new Date()): Email {
  const deadline = new Date(r.deadline);
  const { time, day, place } = localTime(deadline, r.timezone);
  const title = r.statement.replace(/\s+/g, " ").trim();
  const link = `${siteUrl}/debates/${r.debate_id}`;
  const settings = `${siteUrl}/settings`;

  const left = timeLeft(deadline.getTime() - now.getTime());
  const heading = r.is_closing ? `${left} for your closing statement` : `${left} to send your point`;
  const what = r.is_closing ? "It's time for closing statements in" : "It's your team's turn in";
  const until = `Your team has until ${time} on ${day} (${place} time).`;
  const otherwise = r.is_closing
    ? "If yours isn't sent by then, it's left blank. Nobody loses a debate over it."
    : "If no point is sent by then, the debate goes to the other side.";
  const why = `You're getting this because you're on the ${r.side} team.`;

  return {
    // Subjects show on lock screens, so a hidden debate isn't named there.
    subject: `Your team has until ${time}${r.is_hidden ? "" : `: ${title}`}`,
    text: [
      heading,
      `${what} "${unlinked(title)}"`,
      `${until} ${otherwise}`,
      `Open the debate: ${link}`,
      `${why} You can turn these emails off in Settings: ${settings}`,
      "OneJoy. Questions? onejoybible@gmail.com",
    ].join("\n\n"),
    html: page({
      heading,
      preview: until,
      paragraphs: [`${what} &ldquo;${escape(unlinked(title))}&rdquo;`, `${until} ${otherwise}`],
      link,
      footer: `${why} You can turn these emails off in <a href="${settings}" style="color: #6b7285">Settings</a>.`,
      siteUrl,
    }),
  };
}

const SERIF = "Georgia, 'Times New Roman', serif";

/** Everything passed in is already safe to put in HTML. */
function page(p: {
  heading: string;
  preview: string;
  paragraphs: string[];
  link: string;
  footer: string;
  siteUrl: string;
}): string {
  const paragraphs = p.paragraphs
    .map(
      (words) =>
        `<p class="oj-text" style="margin: 0 0 16px; font: 16px/1.6 ${SERIF}; color: #333a4d; overflow-wrap: anywhere">${words}</p>`,
    )
    .join("\n                ");
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <meta name="supported-color-schemes" content="light dark" />
    <title>${p.heading}</title>
    <style>
      @media (prefers-color-scheme: dark) {
        .oj-page { background: #0e1526 !important; }
        .oj-card { background: #161d33 !important; }
        .oj-title { color: #f3f4f8 !important; }
        .oj-text { color: #c9cddb !important; }
        .oj-muted, .oj-muted a { color: #9aa2b8 !important; }
      }
      @media (max-width: 600px) {
        .oj-body { padding: 28px 22px !important; }
      }
    </style>
  </head>
  <body class="oj-page" style="margin: 0; padding: 0; background: #f7f5ee">
    <div style="display: none; max-height: 0; overflow: hidden">${p.preview}</div>
    <table role="presentation" class="oj-page" width="100%" cellpadding="0" cellspacing="0" border="0" style="background: #f7f5ee">
      <tr>
        <td align="center" style="padding: 32px 12px">
          <table role="presentation" class="oj-card" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 560px; background: #ffffff; border-radius: 16px; overflow: hidden">
            <tr>
              <td align="left" style="background: #fbe106; padding: 22px 32px">
                <img src="${p.siteUrl}/email/onejoy-logo.png" width="160" height="73" alt="OneJoy" style="display: block; border: 0; width: 160px; height: 73px; color: #14213d; font: 600 28px Georgia, serif" />
              </td>
            </tr>
            <tr>
              <td class="oj-body" style="padding: 36px 32px 32px">
                <h1 class="oj-title" style="margin: 0 0 16px; font: 600 26px/1.25 ${SERIF}; color: #14213d">${p.heading}</h1>
                ${paragraphs}
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top: 28px">
                  <tr>
                    <td style="background: #fbe106; border-radius: 10px">
                      <a href="${p.link}" style="display: inline-block; padding: 14px 26px; font: 700 16px ${SERIF}; color: #14213d; text-decoration: none; border-radius: 10px">Open the debate</a>
                    </td>
                  </tr>
                </table>
                <p class="oj-muted" style="margin: 28px 0 0; font: 13px/1.5 Arial, sans-serif; color: #6b7285">If the button doesn't work, copy this address into your browser:<br /><span style="word-break: break-all">${p.link}</span></p>
              </td>
            </tr>
          </table>
          <p class="oj-muted" style="margin: 20px 0 0; max-width: 560px; font: 13px/1.5 Arial, sans-serif; color: #6b7285">${p.footer}</p>
          <p class="oj-muted" style="margin: 8px 0 0; font: 13px/1.5 Arial, sans-serif; color: #6b7285">OneJoy · Questions? <a href="mailto:onejoybible@gmail.com" style="color: #6b7285">onejoybible@gmail.com</a></p>
        </td>
      </tr>
    </table>
  </body>
</html>
`;
}
