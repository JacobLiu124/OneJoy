import { Suspense } from "react";
import { GroupCard } from "@/components/GroupCard";
import { Button, Input, LinkButton, PageTitle, Select, Skeleton } from "@/components/ui";
import { DENOMINATIONS } from "@/lib/denominations";
import { getMyGroups, requireViewer } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Groups" };

type Search = Promise<{ q?: string; denomination?: string }>;

export default function GroupsPage({ searchParams }: { searchParams: Search }) {
  return (
    <div>
      {/* The button drops below the title only when there's no room beside it (a phone with large text). */}
      <div className="flex flex-wrap items-start justify-between gap-x-4">
        <div className="min-w-0 flex-[1_1_8rem]">
          <PageTitle sub="Read and talk with your church or friends.">Groups</PageTitle>
        </div>
        <LinkButton href="/groups/new" className="mb-6 shrink-0 whitespace-nowrap">
          New group
        </LinkButton>
      </div>
      <Suspense fallback={<Skeleton className="h-64" />}>
        <GroupLists searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function GroupLists({ searchParams }: { searchParams: Search }) {
  const viewer = await requireViewer();
  const { q = "", denomination = "" } = await searchParams;
  const supabase = await createClient();

  let discover = supabase
    .from("groups")
    .select("id, name, slug, description, visibility, denomination, group_members(count)")
    .eq("visibility", "public")
    .order("created_at", { ascending: false })
    .limit(50);
  if (q.trim()) discover = discover.ilike("name", `%${q.trim().replace(/[%_]/g, "")}%`);
  if (denomination) discover = discover.eq("denomination", denomination);

  const [mine, found] = await Promise.all([getMyGroups(viewer.id), discover]);
  const mineIds = new Set(mine.map((g) => g.id));
  const { data: mineFull } = mine.length
    ? await supabase
        .from("groups")
        .select("id, name, slug, description, visibility, denomination")
        .in("id", [...mineIds])
    : { data: [] };

  return (
    <div className="space-y-10">
      <section>
        <h2 className="mb-3 text-lg font-bold">Your groups</h2>
        {mine.length === 0 ? (
          <p className="text-muted">You&apos;re not in any groups yet. Join one below or create your own.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {(mineFull ?? []).map((g) => (
              <GroupCard key={g.id} group={g} role={mine.find((m) => m.id === g.id)?.role} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">Discover public groups</h2>
        <form className="mb-4 flex flex-col gap-2 sm:flex-row">
          <Input bright name="q" defaultValue={q} placeholder="Search by name" className="sm:flex-1" />
          <Select name="denomination" defaultValue={denomination} className="sm:w-60">
            <option value="">All denominations</option>
            {DENOMINATIONS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </Select>
          <Button>Search</Button>
        </form>
        {(found.data ?? []).length === 0 ? (
          <p className="text-muted">No public groups match.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {(found.data ?? []).map((g) => (
              <GroupCard
                key={g.id}
                group={g}
                members={g.group_members?.[0]?.count ?? 0}
                role={mineIds.has(g.id) ? "joined" : undefined}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
