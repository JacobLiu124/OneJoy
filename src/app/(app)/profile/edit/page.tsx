import { Suspense } from "react";
import { BackLink } from "@/components/BackLink";
import { PageTitle, Skeleton } from "@/components/ui";
import { requireViewer } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { usernameLockedUntil } from "@/lib/username";
import { EditProfileForm } from "./form";

export const metadata = { title: "Edit Profile" };

export default function EditProfilePage() {
  return (
    <div className="grid gap-6">
      <BackLink href="/profile">Profile</BackLink>
      <PageTitle>Edit Profile</PageTitle>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Edit />
      </Suspense>
    </div>
  );
}

async function Edit() {
  const viewer = await requireViewer();
  const { profile } = viewer;
  const supabase = await createClient();
  const [list, pending] = await Promise.all([
    supabase.from("protestant_denominations").select("name").order("name"),
    supabase
      .from("denomination_requests")
      .select("name")
      .eq("user_id", viewer.id)
      .eq("status", "pending")
      .maybeSingle(),
  ]);

  const lockedUntil = usernameLockedUntil(profile.username_changed_at, profile.timezone);

  return (
    <EditProfileForm
      readOnly={profile.is_demo}
      usernameLockedUntil={lockedUntil}
      denominations={(list.data ?? []).map((d) => d.name)}
      initial={{
        displayName: profile.display_name,
        bio: profile.bio ?? "",
        username: profile.username,
        denomination: profile.denomination ?? "",
        // A name waiting for review shows in the "not listed" box so it can be edited.
        detail: profile.denomination_detail ?? pending.data?.name ?? "",
      }}
    />
  );
}
