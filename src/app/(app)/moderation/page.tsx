import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionButton } from "@/components/ActionButton";
import { Badge, Card, PageTitle, Skeleton } from "@/components/ui";
import { getDebateModeration } from "@/lib/debate-queries";
import { formatTime } from "@/lib/format";
import { requireViewer } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { FORMER_USER } from "@/lib/types";
import { reviewDenominationAction } from "./actions";
import { DebateActionLine, DebateModerationSections } from "./debates";
import { ReportActions } from "./report-actions";

export const metadata = { title: "Moderation" };

const REASONS: Record<string, string> = {
  spam: "Spam",
  harassment: "Harassment",
  inappropriate: "Inappropriate",
  other: "Other",
};

export default function ModerationPage() {
  return (
    <div>
      <PageTitle sub="Reports from the spaces you moderate.">Moderation</PageTitle>
      <Suspense fallback={<Skeleton className="h-64" />}>
        <Queue />
      </Suspense>
    </div>
  );
}

async function Queue() {
  const viewer = await requireViewer();
  const supabase = await createClient();
  const isSiteAdmin = viewer.profile.is_site_admin;

  const { data: modGroups } = await supabase
    .from("group_members")
    .select("group_id")
    .eq("user_id", viewer.id)
    .eq("banned", false)
    .in("role", ["owner", "admin"]);
  const myModGroups = new Set((modGroups ?? []).map((g) => g.group_id));
  if (!isSiteAdmin && myModGroups.size === 0) notFound();

  const [reports, log, requests, debates] = await Promise.all([
    supabase
      .from("reports")
      .select("*, groups(name, slug, visibility)")
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("moderation_actions").select("*").order("created_at", { ascending: false }).limit(50),
    isSiteAdmin
      ? supabase
          .from("denomination_requests")
          .select("id, name, created_at, profiles!denomination_requests_user_id_fkey(username, display_name)")
          .eq("status", "pending")
          .order("created_at")
      : Promise.resolve({ data: [] as never[] }),
    isSiteAdmin ? getDebateModeration() : null,
  ]);

  // RLS also returns reports the viewer filed themselves; keep only ones they moderate.
  const queue = (reports.data ?? []).filter((r) =>
    r.is_global
      ? isSiteAdmin
      : r.group_id && (myModGroups.has(r.group_id) || (isSiteAdmin && r.groups?.visibility === "public")),
  );
  const tz = viewer.profile.timezone;
  const actions = [
    ...(log.data ?? []).map((a) => ({
      id: a.id,
      at: a.created_at,
      line: (
        <>
          <span className="font-medium">@{a.actor_username}</span> {a.action.replace("_", " ")}{" "}
          {a.target_username && <span className="font-medium">@{a.target_username}</span>}{" "}
          <span className="text-muted">
            in {a.is_global ? "the global thread" : (a.group_name ?? "a deleted group")},{" "}
            {formatTime(a.created_at, tz)}
            {a.reason && `. Reason: ${a.reason}`}
          </span>
        </>
      ),
    })),
    ...(debates?.log ?? []).map((a) => ({
      id: a.id,
      at: a.created_at,
      line: <DebateActionLine action={a} removed={debates!.removed} timeZone={tz} />,
    })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  return (
    <div className="space-y-10">
      {debates && <DebateModerationSections data={debates} viewerId={viewer.id} timeZone={tz} />}
      {isSiteAdmin && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">Denomination requests ({(requests.data ?? []).length})</h2>
          {(requests.data ?? []).length === 0 ? (
            <p className="text-muted">
              No requests. When someone picks Other Protestant and types a denomination that isn&apos;t
              listed, it shows up here.
            </p>
          ) : (
            <ul className="divide-line border-line bg-surface divide-y rounded-2xl border">
              {(requests.data ?? []).map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block font-semibold">{r.name}</span>
                    <span className="text-muted text-sm">
                      from @{r.profiles?.username}, {formatTime(r.created_at, tz)}
                    </span>
                  </span>
                  <span className="flex flex-wrap gap-2">
                    <ActionButton variant="primary" action={reviewDenominationAction.bind(null, r.id, true)}>
                      Approve
                    </ActionButton>
                    <ActionButton variant="ghost" action={reviewDenominationAction.bind(null, r.id, false)}>
                      Reject
                    </ActionButton>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Open reports ({queue.length})</h2>
        {queue.length === 0 && (
          <p className="text-muted">Nothing to review. Reports from your groups will show up here.</p>
        )}
        {queue.map((r) => (
          <Card key={r.id} className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge className="bg-danger/10 text-danger">{REASONS[r.reason]}</Badge>
              <span className="text-muted">
                {r.is_global ? "Global thread" : r.groups?.name}, reported by @{r.reporter_username} on{" "}
                {formatTime(r.created_at, tz)}
              </span>
            </div>
            <blockquote className="bg-surface rounded-xl p-3 text-sm whitespace-pre-wrap">
              <span className="font-medium">
                {r.target_username === FORMER_USER ? FORMER_USER : `@${r.target_username}`}{" "}
                {r.comment_id ? "commented" : "posted"}:
              </span>
              {"\n"}
              {r.content_snapshot || "(no text)"}
            </blockquote>
            {r.note && <p className="text-muted text-sm">Note: {r.note}</p>}
            {r.post_id && (
              <Link href={`/posts/${r.post_id}`} className="text-accent text-sm font-medium hover:underline">
                View in context
              </Link>
            )}
            <ReportActions
              report={{ ...r, group_name: r.groups?.name ?? null }}
              canDeleteGroup={isSiteAdmin && r.groups?.visibility === "public"}
            />
          </Card>
        ))}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">Recent actions</h2>
        {actions.length === 0 ? (
          <p className="text-muted">No actions yet.</p>
        ) : (
          <ul className="divide-line border-line bg-surface divide-y rounded-2xl border">
            {actions.slice(0, 50).map((a) => (
              <li key={a.id} className="px-4 py-3 text-sm wrap-anywhere">
                {a.line}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
