import { PenLine } from "lucide-react";
import { Suspense } from "react";
import { Avatar } from "@/components/Avatar";
import { StreakStats } from "@/components/TodayMargin";
import { LinkButton, Skeleton } from "@/components/ui";
import { YourShelf } from "@/components/YourShelf";
import { localToday } from "@/lib/dates";
import { denominationLabel } from "@/lib/denominations";
import { requireViewer } from "@/lib/queries";
import { type BookRow, buildShelf, shelfSummary } from "@/lib/shelf";
import { computeStreak } from "@/lib/streak";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div data-wide>
          <Skeleton className="h-96" />
        </div>
      }
    >
      <Profile />
    </Suspense>
  );
}

async function Profile() {
  const viewer = await requireViewer();
  const { profile } = viewer;
  const supabase = await createClient();
  const today = localToday(profile.timezone);

  const [books, read, checkIns, goals, pending] = await Promise.all([
    supabase.from("bible_books").select("position, name, chapters, testament, section").order("position"),
    supabase.from("chapters_read").select("book, chapter, read_at").limit(2000),
    supabase.from("check_ins").select("local_date"),
    supabase.from("goal_history").select("effective_week_start, goal"),
    supabase
      .from("denomination_requests")
      .select("name")
      .eq("user_id", viewer.id)
      .eq("status", "pending")
      .maybeSingle(),
  ]);

  const dates = (checkIns.data ?? []).map((c) => c.local_date);
  const shelf = buildShelf((books.data ?? []) as BookRow[], read.data ?? []);
  const streak = computeStreak({
    checkIns: dates,
    goalHistory: (goals.data ?? []).map((g) => ({
      effectiveWeekStart: g.effective_week_start,
      goal: g.goal,
    })),
    today,
  });
  const denomination = profile.denomination_detail ?? denominationLabel(profile.denomination);

  return (
    <div data-wide className="grid gap-12">
      <header className="flex flex-wrap items-start gap-x-6 gap-y-4">
        <Avatar name={profile.display_name} seed={profile.username} size={72} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-4xl leading-tight sm:text-5xl">{profile.display_name}</h1>
          <p className="text-muted mt-1 font-mono text-sm">
            @{profile.username}
            {denomination && <span className="font-sans"> · {denomination}</span>}
          </p>
          {pending.data && (
            <p className="text-muted mt-1 text-sm">
              &ldquo;{pending.data.name}&rdquo; is waiting for moderator review.
            </p>
          )}
          {profile.bio ? (
            <p className="mt-3 max-w-[60ch] text-lg leading-relaxed">{profile.bio}</p>
          ) : (
            <p className="text-muted mt-3">No bio yet.</p>
          )}
        </div>
        <LinkButton href="/profile/edit" variant="secondary">
          <PenLine size={16} aria-hidden /> Edit Profile
        </LinkButton>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start">
        <StreakStats streak={streak} readToday={dates.includes(today)} />
        <dl className="mt-5 grid grid-cols-2 gap-2.5">
          {[
            ["Books done", `${shelf.booksDone}`, `of ${shelf.books.length}`],
            [
              "Chapters read",
              shelf.chaptersRead.toLocaleString("en-US"),
              `of ${shelf.totalChapters.toLocaleString("en-US")}`,
            ],
          ].map(([label, value, of]) => (
            <div key={label} className="border-line bg-surface grid gap-1.5 rounded-xl border px-3.5 py-3">
              <dt className="text-muted font-mono text-[10px] font-semibold tracking-wider uppercase">
                {label}
              </dt>
              <dd className="flex items-baseline gap-1.5">
                <b className="font-display text-ink text-[34px] leading-none font-normal">{value}</b>
                <span className="text-muted font-mono text-xs">{of}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <section aria-labelledby="your-shelf">
        <h2 id="your-shelf" className="font-display text-4xl">
          Your Shelf
        </h2>
        <p className="text-muted mt-2 mb-6">{shelfSummary(shelf)}</p>
        <YourShelf shelf={shelf} readOnly={profile.is_demo} />
      </section>
    </div>
  );
}
