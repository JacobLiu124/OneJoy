// Sends a batch one at a time and reports each one. Plain TypeScript, so Vitest can test it.

const words = (fault: unknown) => (fault instanceof Error ? fault.message : String(fault));

/** `finish` gets null for a sent one, or what went wrong. One fault never stops the rest. */
export async function sendAll<R extends { id: string }>(
  reminders: R[],
  send: (reminder: R) => Promise<void>,
  finish: (id: string, error: string | null) => Promise<void>,
): Promise<{ sent: number; failed: number }> {
  const count = { sent: 0, failed: 0 };
  for (const reminder of reminders) {
    let error: string | null = null;
    try {
      await send(reminder);
      count.sent++;
    } catch (fault) {
      error = words(fault);
      count.failed++;
    }
    // A sent one that isn't recorded goes out again, so this is worth more than one try.
    for (let tries = 1; tries <= 3; tries++) {
      try {
        await finish(reminder.id, error);
        break;
      } catch (fault) {
        if (tries === 3) console.error(`couldn't record reminder ${reminder.id}: ${words(fault)}`);
        else await new Promise((done) => setTimeout(done, 500));
      }
    }
  }
  return count;
}
