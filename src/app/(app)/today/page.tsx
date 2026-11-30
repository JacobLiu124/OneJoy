import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { PostCard, PostList } from "@/components/PostCard";
import { ReadToday } from "@/components/ReadToday";
import { FriendsToday, ShelfPeek, StreakStats, WeekTicks } from "@/components/TodayMargin";
import { SectionTitle, Skeleton } from "@/components/ui";
import { addDays, localToday, weekStart } from "@/lib/dates";
import { formatDay } from "@/lib/format";
import { getMyGroups, requireViewer } from "@/lib/queries";
import { defaultShareDestination } from "@/lib/share";
import { type BookRow, buildShelf, shelfWindow } from "@/lib/shelf";
import { computeStreak } from "@/lib/streak";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Today" };

export default function TodayPage() {
  return (
    <Suspense fallback={<TodaySkeleton />}>
      <Today />
    </Suspense>
  );
}

function TodaySkeleton() {
  return (
    <div data-wide className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18.5rem]">
      <div className="space-y-6 lg:pl-14">
        <Skeleton className="h-5 w-72" />
        <Skeleton className="h-24 w-80" />
        <Skeleton className="h-14 w-96 max-w-full" />
        <Skeleton className="h-40" />
      </div>
      <Skeleton className="h-96" />
    </div>
  );
}

const pad3 = (n: number) => String(n).padStart(3, "0");

async function Today() {
  const viewer = await requireViewer();
  const supabase = await createClient();
  const tz = viewer.profile.timezone;
  const today = localToday(tz);
  const readOnly = viewer.profile.is_demo;

  const [schedule, plan, checkIns, goals, groups, global, friends, myPosts, bookRows, chaptersRead] =
    await Promise.all([
      supabase.from("reading_schedule").select("label").eq("day", today).maybeSingle(),
      supabase.from("reading_schedule").select("day, book, chapter").order("day").limit(2000),
      supabase.from("check_ins").select("local_date, created_at").gte("local_date", addDays(today, -400)),
      supabase.from("goal_history").select("effective_week_start, goal"),
      getMyGroups(viewer.id),
      supabase
        .from("feed_posts")
        .select("*")
        .is("group_id", null)
        .eq("reading_date", today)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase.rpc("friends_read_today"),
      supabase
        .from("feed_posts")
        .select("group_id")
        .eq("author_id", viewer.id)
        .not("group_id", "is", null)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase.from("bible_books").select("position, name, chapters, testament, section").order("position"),
      supabase.from("chapters_read").select("book, chapter, read_at").limit(2000),
    ]);

  const rows = checkIns.data ?? [];
  const dates = rows.map((c) => c.local_date);
  const todaysCheckIn = rows.find((c) => c.local_date === today) ?? null;
  const streak = computeStreak({
    checkIns: dates,
    goalHistory: (goals.data ?? []).map((g) => ({
      effectiveWeekStart: g.effective_week_start,
      goal: g.goal,
    })),
    today,
  });
  const monday = weekStart(today);
  const week = Array.from({ length: 7 }, (_, i) => dates.includes(addDays(monday, i)));
  const todayIndex = Math.round((Date.parse(today) - Date.parse(monday)) / 86_400_000);
  const friendList = [...(friends.data ?? [])].sort((a, b) => b.checked_in_at.localeCompare(a.checked_in_at));
  const chapter = schedule.data?.label ?? null;
  const posts = global.data ?? [];
  const defaultDestination = defaultShareDestination(
    (myPosts.data ?? []).map((p) => p.group_id),
    groups.map((g) => g.id),
  );

  const planDays = plan.data ?? [];
  const shelf = buildShelf((bookRows.data ?? []) as BookRow[], chaptersRead.data ?? []);
  const planDay = planDays.findIndex((d) => d.day === today) + 1;
  const eyebrow = [
    formatDay(today),
    planDay > 0 ? `Day ${pad3(planDay)} of ${planDays.length}` : null,
    chapter ? "Today's chapter for everyone" : "A free day",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      data-wide
      className="before:bg-margin relative grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_18.5rem] lg:before:absolute lg:before:inset-y-0 lg:before:left-8 lg:before:w-px"
    >
      <section className="min-w-0 lg:col-start-1 lg:pl-16">
        <p className="text-muted font-mono text-xs tracking-wide uppercase">{eyebrow}</p>
        {chapter ? (
          <>
            <h1 className="font-display mt-3 mb-4 text-[clamp(4rem,8vw,7rem)] leading-[0.95]">
              <span className={`mark ${todaysCheckIn ? "" : "mark-pending"}`}>{chapter}</span>
            </h1>
            <p className="text-muted mb-7 max-w-[54ch] text-lg">
              Read it in your own Bible, or read something else today. Either way, check in when you&apos;re
              done.
            </p>
          </>
        ) : (
          <>
            <h1 className="font-display mt-3 mb-4 text-5xl leading-tight">A quiet day</h1>
            <p className="text-muted mb-7 max-w-[54ch] text-lg">
              No chapter is scheduled today. Read anything you like, then check in.
            </p>
          </>
        )}

        <ReadToday
          checkedIn={Boolean(todaysCheckIn)}
          checkedInAt={todaysCheckIn?.created_at ?? null}
          readOnly={readOnly}
          chapter={chapter}
          groups={groups.map(({ id, name }) => ({ id, name }))}
          defaultDestination={defaultDestination}
        />
      </section>

      <aside
        aria-label="Your week"
        className="border-line bg-surface-2 grid content-start gap-9 rounded-2xl p-5 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:-my-10 lg:-mr-10 lg:rounded-none lg:border-l lg:px-7 lg:py-10"
      >
        <div>
          <WeekTicks read={week} todayIndex={todayIndex} streak={streak} />
          <StreakStats streak={streak} readToday={Boolean(todaysCheckIn)} />
        </div>
        <FriendsToday friends={friendList} inAnyGroup={groups.length > 0} />
        <ShelfPeek
          books={shelfWindow(shelf.books, shelf.current)}
          current={shelf.current}
          empty={shelf.chaptersRead === 0}
        />
      </aside>

      <section className="min-w-0 lg:col-start-1 lg:pl-16">
        <SectionTitle
          action={
            <Link
              href={`/global/${addDays(today, -1)}`}
              className="text-accent inline-flex min-h-11 items-center gap-0.5 text-sm font-medium hover:underline"
            >
              <ChevronLeft size={16} aria-hidden /> Yesterday
            </Link>
          }
        >
          {chapter ? `Everyone on ${chapter}` : "The global thread"}
        </SectionTitle>
        {posts.length === 0 ? (
          <p className="text-muted py-6">No one has shared yet today. Check in and share what stood out.</p>
        ) : (
          <PostList>
            {posts.map((p) => (
              <PostCard
                key={p.id}
                post={p}
                viewerId={viewer.id}
                timeZone={tz}
                readOnly={readOnly}
                showReference={p.reference !== chapter}
              />
            ))}
          </PostList>
        )}
      </section>
    </div>
  );
}
