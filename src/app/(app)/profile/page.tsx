import { PenLine, Settings } from "lucide-react";
import { Suspense } from "react";
import { Avatar } from "@/components/Avatar";
import { ProfileStats } from "@/components/ProfileStats";
import { LinkButton, Skeleton } from "@/components/ui";
import { addDays, localToday, weekStart } from "@/lib/dates";
import { denominationLabel } from "@/lib/denominations";
import { getShelf, requireViewer } from "@/lib/queries";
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

  const [shelf, checkIns, goals, pending] = await Promise.all([
    getShelf(),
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
  const streak = computeStreak({
    checkIns: dates,
    goalHistory: (goals.data ?? []).map((g) => ({
      effectiveWeekStart: g.effective_week_start,
      goal: g.goal,
    })),
    today,
  });
  const monday = weekStart(today);
  const readThisWeek = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter(
    (d) => d <= today && dates.includes(d),
  ).length;
  const denomination = profile.denomination_detail ?? denominationLabel(profile.denomination);

  return (
    <div data-wide className="grid gap-12">
      <header className="flex flex-wrap items-start gap-x-6 gap-y-4">
        <Avatar name={profile.display_name} seed={profile.username} size={72} />
        {/* At least 12rem wide: when there isn't room beside the avatar, the name moves onto its own line. */}
        <div className="min-w-[12rem] flex-1 [overflow-wrap:anywhere]">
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
        {/* On a phone the buttons shrink to their icons so the name keeps the room. */}
        <div className="flex gap-2">
          <LinkButton href="/profile/edit" variant="secondary" className="max-sm:size-11 max-sm:px-0">
            <PenLine size={16} aria-hidden />
            <span className="max-sm:sr-only">Edit Profile</span>
          </LinkButton>
          <LinkButton href="/settings" variant="secondary" className="max-sm:size-11 max-sm:px-0">
            <Settings size={16} aria-hidden />
            <span className="max-sm:sr-only">Settings</span>
          </LinkButton>
        </div>
      </header>

      <ProfileStats streak={streak} readThisWeek={readThisWeek} shelf={shelf} />
    </div>
  );
}
