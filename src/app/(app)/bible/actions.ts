"use server";

import { type ActionResult, runAction } from "@/lib/actions";

/** Mark or unmark chapters of one book in Your Bible. */
export async function setChaptersReadAction(
  book: string,
  chapters: number[],
  isRead: boolean,
): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("set_chapters_read", { book, chapters, is_read: isRead }));
}
