import { z } from "zod";
import { DENOMINATION_VALUES } from "./denominations";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const signUpSchema = z.object({
  email: z.string().trim().email("Enter a valid email."),
  password: z.string().min(8, "Use at least 8 characters."),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,24}$/, "3–24 letters, numbers or underscores."),
  displayName: z.string().trim().min(1, "Enter your name.").max(40),
  ageConfirmed: z.literal("on", { message: "You must be 13 or older." }),
  timezone: z.string().min(1).default("UTC"),
});

export const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email."),
  password: z.string().min(1, "Enter your password."),
});

export const readingPostSchema = z
  .object({
    body: optionalText(1000),
    verseRef: optionalText(60),
    verseText: optionalText(500),
    // What was read, when it wasn't today's chapter ("I read today" counts any reading).
    readRef: optionalText(60),
  })
  .refine((v) => v.body || v.verseText, {
    message: "Write a reflection or add a scripture that stood out.",
  });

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

/** First error message from a failed parse, for showing next to a form. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check the form.";
}
