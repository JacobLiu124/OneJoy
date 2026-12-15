/** "23 Nov, 2:15 pm" in the viewer's timezone. */
export function formatTime(iso: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone,
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toUTCString();
  }
}

/** "Monday 23 November" for a 'YYYY-MM-DD' date. */
export function formatDay(date: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(date + "T00:00:00Z"));
}

function inZone(iso: string, timeZone: string, options: Intl.DateTimeFormatOptions): string {
  const at = new Date(iso);
  try {
    return new Intl.DateTimeFormat("en-GB", { ...options, timeZone }).format(at);
  } catch {
    return new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(at);
  }
}

/** "Thu 17 Dec" */
export function formatShortDay(iso: string, timeZone: string): string {
  return inZone(iso, timeZone, { weekday: "short", day: "numeric", month: "short" }).replace(",", "");
}

/** "Thu 17 Dec, 6 pm" in the viewer's timezone, for something still to come. */
export function formatWhen(iso: string, timeZone: string): string {
  const time = inZone(iso, timeZone, { hour: "numeric", minute: "2-digit", hour12: true })
    .replace(":00", "")
    .replace(/^0(?!\d)/, "12");
  return `${formatShortDay(iso, timeZone)}, ${time}`;
}

/** "4h ago", then the day once it's been more than a day. */
export function ago(iso: string, timeZone: string, now: Date): string {
  const minutes = Math.floor((now.getTime() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h ago`;
  return formatShortDay(iso, timeZone);
}
