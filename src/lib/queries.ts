import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getViewer, type Viewer } from "@/lib/viewer";
import { type BookRow, buildShelf, type Shelf } from "@/lib/shelf";
import type { GroupOption } from "@/lib/types";

/**
 * The viewer, or a redirect that signs out. Signed-out visitors never reach pages
 * (the proxy sends them to /sign-in), so no viewer here means a stale session whose
 * account is gone: clear it rather than bounce between /sign-in and /today.
 */
export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/auth/sign-out");
  return viewer;
}

/** Groups the viewer is an active (not banned) member of. */
export async function getMyGroups(
  viewerId: string,
): Promise<(GroupOption & { slug: string; role: string; visibility: string })[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("group_members")
    .select("role, groups!inner(id, name, slug, visibility)")
    .eq("user_id", viewerId)
    .eq("banned", false)
    .order("joined_at");
  return (data ?? []).map((m) => ({ ...m.groups, role: m.role }));
}

/** Whether the viewer moderates anything (owner/admin of a group, or site admin). */
export async function moderatesSomething(viewer: Viewer): Promise<boolean> {
  if (viewer.profile.is_site_admin) return true;
  const supabase = await createClient();
  const { count } = await supabase
    .from("group_members")
    .select("group_id", { count: "exact", head: true })
    .eq("user_id", viewer.id)
    .eq("banned", false)
    .in("role", ["owner", "admin"]);
  return (count ?? 0) > 0;
}

/** The viewer's shelf: the 66 books with the chapters they've marked as read. */
export async function getShelf(): Promise<Shelf> {
  const supabase = await createClient();
  const [books, read] = await Promise.all([
    supabase.from("bible_books").select("position, name, chapters, testament, section").order("position"),
    supabase.from("chapters_read").select("book, chapter, read_at").limit(2000),
  ]);
  return buildShelf((books.data ?? []) as BookRow[], read.data ?? []);
}
