import { CalendarDays, Shield } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { BottomNav, SideNav, TopNav } from "@/components/AppNav";
import { Avatar } from "@/components/Avatar";
import { Logo } from "@/components/Logo";
import { NoticeBanner } from "@/components/NoticeBanner";
import { ThemeToggle } from "@/components/ThemeToggle";
import { RailShelf } from "@/components/TodayMargin";
import { type BookRow, buildShelf, shelfWindow } from "@/lib/shelf";
import { createClient } from "@/lib/supabase/server";
import { moderatesSomething } from "@/lib/queries";
import { getViewer } from "@/lib/viewer";

const toolLink =
  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-muted hover:bg-wash hover:text-ink";
const railTool =
  "flex min-h-10 items-center gap-3 rounded-l-xl py-2 pl-4 text-sm hover:bg-rail-hover transition-colors";

async function ExtraLinks({ inRail = false }: { inRail?: boolean }) {
  const viewer = await getViewer();
  if (!viewer) return null;
  const mod = await moderatesSomething(viewer);
  return (
    <>
      {viewer.profile.is_demo && (
        <span
          className={`bg-tab text-ink rounded-full px-3 py-1 text-xs font-semibold ${inRail ? "mr-5 self-start" : ""}`}
        >
          Demo, read-only
        </span>
      )}
      {mod && (
        <Link href="/moderation" className={inRail ? railTool : toolLink}>
          <Shield size={16} aria-hidden />
          <span className={inRail ? "" : "hidden md:inline"}>Moderation</span>
        </Link>
      )}
      {viewer.profile.is_site_admin && (
        <Link href="/admin/schedule" className={inRail ? railTool : toolLink}>
          <CalendarDays size={16} aria-hidden />
          <span className={inRail ? "" : "hidden md:inline"}>Schedule</span>
        </Link>
      )}
    </>
  );
}

async function Me() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const { profile } = viewer;
  return (
    <Link href="/profile" className="flex min-w-0 items-center gap-2.5 text-sm">
      <Avatar name={profile.display_name} seed={profile.username} size={34} />
      <span className="min-w-0">
        <span className="block truncate font-semibold">{profile.display_name}</span>
        <span className="block truncate font-mono text-[11px] opacity-70">@{profile.username}</span>
      </span>
    </Link>
  );
}

/** The shelf, compact, in the desktop sidebar: the books around the one you marked last. */
async function SidebarShelf() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const supabase = await createClient();
  const [books, read] = await Promise.all([
    supabase.from("bible_books").select("position, name, chapters, testament, section").order("position"),
    supabase.from("chapters_read").select("book, chapter, read_at").limit(2000),
  ]);
  const shelf = buildShelf((books.data ?? []) as BookRow[], read.data ?? []);
  return (
    <RailShelf
      books={shelfWindow(shelf.books, shelf.current, 4)}
      current={shelf.current}
      empty={shelf.chaptersRead === 0}
    />
  );
}

async function Notices() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("notices")
    .select("id, message, kind")
    .is("acknowledged_at", null)
    .order("created_at");
  return <NoticeBanner notices={data ?? []} />;
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1">
      {/* Desktop: the yellow thumb-index sidebar */}
      <aside className="bg-rail text-rail-ink dark:border-line sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-7 overflow-y-auto py-6 pl-4 lg:flex dark:border-r">
        <Logo href="/today" className="pl-2 text-[27px]" starClassName="fill-[#0f1528] dark:fill-sun-500" />
        <SideNav />
        <div className="grid gap-1">
          <Suspense>
            <ExtraLinks inRail />
          </Suspense>
        </div>
        <Suspense>
          <SidebarShelf />
        </Suspense>
        <div className="mt-auto grid gap-3 pr-5">
          <span className="font-mono text-[10px] font-semibold tracking-widest uppercase opacity-70">
            Appearance
          </span>
          <ThemeToggle variant="rail" />
          <Suspense>
            <Me />
          </Suspense>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phones and tablets: a slim top bar (and bottom tabs on phones) */}
        <header className="border-line bg-bg sticky top-0 z-20 border-b lg:hidden">
          <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
            <Logo href="/today" className="mr-2 text-xl" />
            <TopNav />
            <div className="ml-auto flex items-center gap-1">
              <Suspense>
                <ExtraLinks />
              </Suspense>
            </div>
          </div>
        </header>

        {/* Pages that bring their own right margin (Today) mark themselves data-wide. */}
        <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-6 pb-28 has-[[data-wide]]:max-w-6xl sm:pb-12 lg:px-10 lg:pt-10">
          <Suspense>
            <div className="mb-4 empty:hidden">
              <Notices />
            </div>
          </Suspense>
          {children}
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
