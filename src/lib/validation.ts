import { z } from "zod";
import { DENOMINATION_VALUES } from "./denominations";
import { LIMITS } from "./debates";
import { MIN_PASSWORD_LENGTH, SYMBOL, SYMBOL_MESSAGE } from "./password";
import { countWords } from "./words";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const signUpSchema = z.object({
  email: z.string().trim().email("Enter a valid email."),
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`)
    .regex(SYMBOL, SYMBOL_MESSAGE),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,24}$/, "3–24 letters, numbers or underscores."),
  displayName: z.string().trim().min(1, "Enter your name.").max(40),
  ageConfirmed: z.literal("on", { message: "You must be 16 or older and agree to the terms." }),
  timezone: z.string().min(1).default("UTC"),
});

export const resetPasswordSchema = z.object({
  password: signUpSchema.shape.password,
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email."),
});

export const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email."),
  password: z.string().min(1, "Enter your password."),
});

// Scripture is quoted inside the reflection with @ (#2), so a reading post is its reflection.
const reflection = z.string().trim().min(1, "Write a reflection first.").max(1000);

export const readingPostSchema = z.object({
  body: reflection,
  // What was read. There's no shared chapter, so every reading post says.
  readRef: z
    .string()
    .trim()
    .min(1, "Add what you read, like Psalm 23.")
    .max(60, "Keep what you read to 60 characters, like John 5 or Psalm 23."),
});

/** Editing a reading post changes only its reflection. */
export const readingEditSchema = z.object({ body: reflection });

/** What you read today, saved on your check-in. Blank clears it. */
export const readingSchema = z
  .string()
  .trim()
  .max(60, "Keep what you read to 60 characters, like John 5 or Psalm 23.");

export const generalPostSchema = z.object({
  title: optionalText(120),
  body: z.string().trim().min(1, "Write something first.").max(1000),
});

export const commentSchema = z.object({
  body: z.string().trim().min(1, "Write a comment first.").max(1000),
});

export const groupSchema = z.object({
  name: z.string().trim().min(3, "At least 3 characters.").max(60),
  description: z.string().trim().max(500).default(""),
  rules: z.string().trim().max(2000).default(""),
  visibility: z.enum(["public", "private"]),
  denomination: z
    .enum(DENOMINATION_VALUES)
    .optional()
    .or(z.literal("").transform(() => undefined)),
});

/** Settings: when your day starts and how often you aim to read. */
export const readingSettingsSchema = z.object({
  timezone: z.string().min(1),
  weeklyGoal: z.coerce.number().int().min(1).max(7),
});

/** Edit Profile: who you are. */
export const editProfileSchema = z.object({
  displayName: z.string().trim().min(1, "Enter your name.").max(40),
  bio: z.string().trim().max(150, "Keep your bio to 150 characters.").default(""),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,24}$/, "Use 3 to 24 letters, numbers or underscores."),
  denomination: z
    .enum(DENOMINATION_VALUES)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  // With "Other Protestant": a name from the list, or one typed in for review.
  denominationDetail: z
    .string()
    .trim()
    .max(80, "Keep the denomination's name under 80 characters.")
    .default(""),
});

const wordsUpTo = (max: number, message: string) =>
  z
    .string()
    .trim()
    .refine((v) => countWords(v) <= max, message);
const usernames = (v: string) => [
  ...new Set(
    v
      .toLowerCase()
      .split(/[\s,]+/)
      .map((u) => u.replace(/^@/, ""))
      .filter(Boolean),
  ),
];

/** Starting a debate. The database checks the same limits, and that the start is 1 to 7 days away. */
export const debateSchema = z
  .object({
    statement: z
      .string()
      .trim()
      .min(1, "Add a statement people can be for or against.")
      .max(LIMITS.statement, `Keep the statement to ${LIMITS.statement} characters.`),
    background: wordsUpTo(LIMITS.background, `Keep the background to ${LIMITS.background} words.`).default(
      "",
    ),
    side: z.enum(["affirmative", "negative"], { message: "Choose your side." }),
    teamSize: z.coerce.number().int().min(1).max(4, "Teams are 1 to 4 people a side."),
    turnHours: z.coerce
      .number()
      .refine((v): v is 12 | 24 => v === 12 || v === 24, "Turns last 12 or 24 hours."),
    startsAt: z.string().min(1, "Pick when it starts."),
    access: z.enum(["public", "invited"]),
    readers: z.enum(["everyone", "invited"]).default("everyone"),
    callOut: z
      .string()
      .default("")
      .transform((v) => usernames(v)[0] ?? ""),
    teammates: z.string().default("").transform(usernames),
  })
  .refine((d) => d.teammates.length < d.teamSize, {
    message: "That's more teammates than your side has seats for.",
  })
  .transform(({ access, readers, ...d }) => ({
    ...d,
    isPrivate: access === "invited",
    isHidden: access === "invited" && readers === "invited",
  }));

export const debateCommentSchema = wordsUpTo(
  LIMITS.comment,
  `Keep your comment to ${LIMITS.comment} words.`,
).pipe(z.string().min(1, "Write a comment first."));

/** First error message from a failed parse, for showing next to a form. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check the form.";
}
