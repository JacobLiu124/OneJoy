import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Inbox, markingFor } from "@/components/Inbox";
import { InboxIcon } from "@/components/InboxLive";
import { PostCard, PostList } from "@/components/PostCard";
import { HeadingMark } from "@/components/HeadingMark";
import { ReadToday } from "@/components/ReadToday";
import { StreakStats, WeekTicks } from "@/components/TodayMargin";
import { SectionTitle, Skeleton } from "@/components/ui";
import { addDays, localToday, weekStart } from "@/lib/dates";
import { debatesEnabled, getInbox } from "@/lib/debate-queries";
import { formatDay } from "@/lib/format";
import { getMyGroups, getShelf, requireViewer } from "@/lib/queries";
import { nextReading } from "@/lib/reading";
import { defaultShareDestination } from "@/lib/share";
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
    <div data-wide className="mx-auto grid max-w-4xl gap-10">
      <Skeleton className="h-36" />
      <div className="space-y-6">
        <Skeleton className="h-5 w-72" />
        <Skeleton className="h-24 w-80" />
        <Skeleton className="h-14 w-96 max-w-full" />
        <Skeleton className="h-40" />
      </div>
    </div>
  );
}

async function Today() {
  const viewer = await requireViewer();
  const supabase = await createClient();
  const tz = viewer.profile.timezone;
  const today = localToday(tz);
  const readOnly = viewer.profile.is_demo;

  const [checkIns, goals, groups, global, myPosts, sharedGlobal, shelf, debates, inbox] = await Promise.all([
    supabase
      .from("check_ins")
      .select("local_date, created_at, reading")
      .gte("local_date", addDays(today, -400)),
    supabase.from("goal_history").select("effective_week_start, goal"),
    getMyGroups(viewer.id),
    supabase
      .from("feed_posts")
      .select("*")
      .is("group_id", null)
      .eq("reading_date", today)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("feed_posts")
      .select("group_id")
      .eq("author_id", viewer.id)
      .not("group_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("global_shares").select("reading_date").eq("reading_date", today).maybeSingle(),
    getShelf(),
    debatesEnabled(),
    getInbox(),
  ]);

  const rows = checkIns.data ?? [];
  const dates = rows.map((c) => c.local_date);
  const todaysCheckIn = rows.find((c) => c.local_date === today) ?? null;
  const reading = todaysCheckIn?.reading ?? null;
  const suggestion = nextReading(shelf);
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
  const posts = global.data ?? [];
  const defaultDestination = defaultShareDestination(
    (myPosts.data ?? []).map((p) => p.group_id),
    groups.map((g) => g.id),
  );
  const heading = todaysCheckIn ? (reading ?? "You read today") : (suggestion ?? "Today");

  return (
    <div data-wide className="mx-auto grid max-w-4xl gap-10">
      <section className="min-w-0">
        <div className="flex items-center justify-between gap-4">
          <p className="text-muted font-mono text-xs tracking-wide uppercase">{formatDay(today)}</p>
          {debates && (
            <InboxIcon inbox={{ unread: inbox.unread, at: inbox.readAt }} marking={markingFor(inbox)} />
          )}
        </div>
        <h1 className="font-display mt-3 mb-4 text-[clamp(3.5rem,8vw,7rem)] leading-[0.95] [overflow-wrap:anywhere]">
          {todaysCheckIn ? <HeadingMark key={heading} text={heading} day={today} /> : heading}
        </h1>
        <p className="text-muted mb-7 max-w-[54ch] text-lg">
          {todaysCheckIn
            ? reading
              ? "Logged for today. Share what stood out, or come back tomorrow."
              : "Logged for today. Add what you read to see it here."
            : suggestion
              ? `Up next on Your Bible. Read it, or anything else, then log it.`
              : "Read anything in your own Bible, then log it."}
        </p>

        <ReadToday
          checkedIn={Boolean(todaysCheckIn)}
          reading={reading}
          suggestion={suggestion}
          readOnly={readOnly}
          groups={groups.map(({ id, name, visibility }) => ({ id, name, private: visibility === "private" }))}
          defaultDestination={defaultDestination}
          sharedGlobalToday={Boolean(sharedGlobal.data)}
        />
      </section>

      {debates && <Inbox inbox={inbox} timeZone={tz} readOnly={readOnly} />}

      <section
        aria-label="Your week"
        className="border-line bg-surface-2 grid gap-5 rounded-2xl border p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] md:items-center"
      >
        <WeekTicks read={week} todayIndex={todayIndex} streak={streak} />
        <StreakStats streak={streak} />
      </section>

      <section className="min-w-0">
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
          Global thread
        </SectionTitle>
        {posts.length === 0 ? (
          <p className="text-muted py-6">
            No one has shared yet today. Log your read and share what stood out.
          </p>
        ) : (
          <PostList>
            {posts.map((p) => (
              <PostCard
                key={p.id}
                post={p}
                viewerId={viewer.id}
                timeZone={tz}
                readOnly={readOnly}
                showReference
              />
            ))}
          </PostList>
        )}
      </section>
    </div>
  );
}
