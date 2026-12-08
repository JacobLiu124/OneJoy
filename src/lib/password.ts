export type Strength = { level: "weak" | "fair" | "strong"; label: string };

export const MIN_PASSWORD_LENGTH = 8;

/** A symbol is anything that isn't a letter (in any language), a number or a space: ! ? # @ - _ . and so on. */
export const SYMBOL = /[^\p{L}\p{N}\s]/u;
export const SYMBOL_MESSAGE = "Include at least one symbol, like ! ? # or @.";

// A few of the most-guessed passwords. Not a full breach list, just enough to catch the obvious ones.
const COMMON = new Set([
  "password",
  "password1",
  "password123",
  "12345678",
  "123456789",
  "1234567890",
  "qwerty123",
  "qwertyuiop",
  "iloveyou",
  "letmein1",
  "11111111",
  "00000000",
  "abc12345",
  "football",
  "baseball",
  "sunshine",
  "princess",
  "welcome1",
  "jesus123",
  "onejoy123",
]);

/**
 * A simple guide for the sign-up meter: red under 8 characters, a well-known password, or no symbol;
 * yellow for a plain one; green for 10+ characters mixing three kinds (lower, upper, numbers, symbols)
 * or a long passphrase. The 8-character minimum and the symbol are enforced; the colours are advice.
 */
export function passwordStrength(password: string): Strength | null {
  if (!password) return null;
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { level: "weak", label: `Too short: use at least ${MIN_PASSWORD_LENGTH} characters` };
  }
  if (COMMON.has(password.toLowerCase())) {
    return { level: "weak", label: "Too common: pick something harder to guess" };
  }
  if (!SYMBOL.test(password)) {
    return { level: "weak", label: "Add a symbol, like ! ? # or @" };
  }
  const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, SYMBOL].filter((re) => re.test(password)).length;
  if (password.length >= 16 || (password.length >= 10 && kinds >= 3)) {
    return { level: "strong", label: "Strong" };
  }
  return { level: "fair", label: "Okay: longer, or mix in numbers and capitals" };
}
