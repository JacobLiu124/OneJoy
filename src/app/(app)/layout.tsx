import { Shield } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { BottomNav, SideNav, TopNav } from "@/components/AppNav";
import { Avatar } from "@/components/Avatar";
import { Logo } from "@/components/Logo";
import { NoticeBanner } from "@/components/NoticeBanner";
import { RailCollapse, TextSizeRail } from "@/components/DisplayPrefs";
import { ThemeToggle } from "@/components/ThemeToggle";
import { RailShelf } from "@/components/TodayMargin";
import { closestToFinishing } from "@/lib/shelf";
import { createClient } from "@/lib/supabase/server";
import { debatesEnabled, getInbox } from "@/lib/debate-queries";
import { getShelf, moderatesSomething } from "@/lib/queries";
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
          className={`bg-tab text-ink rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${inRail ? "rail-collapsed:hidden mr-5 self-start" : ""}`}
        >
          Demo<span className={inRail ? undefined : "sm:sr-only"}>, read-only</span>
        </span>
      )}
      {mod && (
        <Link href="/moderation" title="Moderation" className={inRail ? railTool : toolLink}>
          <Shield size={16} aria-hidden />
          <span className={inRail ? "rail-collapsed:sr-only" : "sr-only"}>Moderation</span>
        </Link>
      )}
    </>
  );
}

const NAVS = { side: SideNav, top: TopNav, bottom: BottomNav };
const PLAIN = { debates: false, inbox: { unread: 0, at: "" } };

async function LoadedTabs({ kind }: { kind: keyof typeof NAVS }) {
  const Nav = NAVS[kind];
  if (!(await getViewer())) return <Nav {...PLAIN} />;
  const [debates, { unread, readAt }] = await Promise.all([debatesEnabled(), getInbox()]);
  return <Nav debates={debates} inbox={{ unread, at: readAt }} />;
}

/** The tabs. Whether there's a Debates tab, and the count on Today, stream in. */
function Tabs({ kind }: { kind: keyof typeof NAVS }) {
  const Nav = NAVS[kind];
  return (
    <Suspense fallback={<Nav {...PLAIN} />}>
      <LoadedTabs kind={kind} />
    </Suspense>
  );
}

async function Me() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const { profile } = viewer;
  return (
    <Link href="/profile" className="rail-collapsed:justify-center flex min-w-0 items-center gap-2.5 text-sm">
      <Avatar name={profile.display_name} seed={profile.username} size={34} scales />
      <span className="rail-collapsed:sr-only min-w-0">
        <span className="block truncate font-semibold">{profile.display_name}</span>
        <span className="block truncate font-mono text-[0.6875rem] opacity-70">@{profile.username}</span>
      </span>
    </Link>
  );
}

/** The shelf, compact, in the desktop sidebar: the books you're closest to finishing. */
async function SidebarShelf() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const shelf = await getShelf();
  return <RailShelf reading={closestToFinishing(shelf, 4)} />;
}

async function Notices() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const supabase = await createClient();
  const [inInbox, { data }] = await Promise.all([
    debatesEnabled(),
    supabase.from("notices").select("id, message, kind").is("acknowledged_at", null).order("created_at"),
  ]);
  // With an Inbox, news goes there and only warnings stay up here.
  const notices = (data ?? []).filter((n) => !inInbox || n.kind !== "info");
  return <NoticeBanner notices={notices} />;
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1">
      {/* Holds the sidebar's place in the layout; the sidebar itself is fixed to the window. */}
      <div
        aria-hidden
        data-fixed-size
        className="rail-collapsed:w-[5.5rem] hidden w-60 shrink-0 transition-[width] duration-300 lg:block"
      />
      {/* Desktop: the yellow thumb-index sidebar. Fixed, not sticky, so it stays full height even when
          something (a passage popup, say) hangs below the page and the window scrolls past the layout.
          data-fixed-size keeps it one size at every text size (see globals.css). */}
      <aside
        id="app-sidebar"
        data-fixed-size
        className="bg-rail text-rail-ink dark:border-line rail-collapsed:w-[5.5rem] fixed inset-y-0 left-0 hidden w-60 flex-col gap-7 overflow-x-hidden overflow-y-auto py-6 pl-4 transition-[width] duration-300 lg:flex dark:border-r"
      >
        <Logo
          href="/today"
          className="pl-2 text-[1.6875rem]"
          starClassName="fill-[#0f1528] dark:fill-sun-500"
          wordClassName="rail-collapsed:sr-only"
        />
        <Tabs kind="side" />
        <div className="grid gap-1">
          <Suspense>
            <ExtraLinks inRail />
          </Suspense>
        </div>
        <div className="rail-collapsed:hidden">
          <Suspense>
            <SidebarShelf />
          </Suspense>
        </div>
        <div className="rail-collapsed:pr-3 mt-auto grid gap-3 pr-5">
          <div className="rail-collapsed:hidden grid gap-3">
            <span className="font-mono text-[0.625rem] font-semibold tracking-widest uppercase opacity-70">
              Appearance
            </span>
            <ThemeToggle variant="rail" />
          </div>
          {/* Folded, one button flips light and dark in place of the three-way choice. */}
          <div className="rail-collapsed:block hidden">
            <ThemeToggle variant="railIcon" />
          </div>
          {/* Text size stays within reach when collapsed: wide screens with large text want both. */}
          <TextSizeRail />
          <Suspense>
            <Me />
          </Suspense>
          <RailCollapse />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phones and tablets: a slim top bar (and bottom tabs on phones) */}
        <header className="border-line bg-bg sticky top-0 z-20 border-b lg:hidden">
          <div className="mx-auto flex max-w-2xl items-center gap-2 px-4 py-3 md:gap-3">
            <Logo href="/today" className="mr-1 text-xl md:mr-2" />
            <Tabs kind="top" />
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

      <Tabs kind="bottom" />
    </div>
  );
}
