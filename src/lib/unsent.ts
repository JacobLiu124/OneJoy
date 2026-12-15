/**
 * Words typed but not safely on the server yet, kept in this browser tab, so a lost connection, a crash
 * or a reload can't take them. Gone once they're saved, or when the tab closes.
 */
export type Unsent = { text: string; at: number }; // `at`: the draft version or round it was typed against

export function readUnsent(key: string): Unsent | null {
  try {
    const kept = JSON.parse(sessionStorage.getItem(`onejoy:unsent:${key}`) ?? "null");
    return typeof kept?.text === "string" && typeof kept.at === "number" ? kept : null;
  } catch {
    return null; // Storage can be unavailable (private windows).
  }
}

export function keepUnsent(key: string, unsent: Unsent | null) {
  try {
    if (unsent) sessionStorage.setItem(`onejoy:unsent:${key}`, JSON.stringify(unsent));
    else sessionStorage.removeItem(`onejoy:unsent:${key}`);
  } catch {
    // Nothing to do: the text is still in the box.
  }
}
