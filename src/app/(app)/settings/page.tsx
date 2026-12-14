import { ChevronDown, ChevronRight, LogOut } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/ActionButton";
import { TextSizeSetting } from "@/components/DisplayPrefs";
import { ContactLink } from "@/components/LegalPage";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button, Card, Skeleton } from "@/components/ui";
import { debatesEnabled } from "@/lib/debate-queries";
import { requireViewer } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../../(auth)/actions";
import { unblockUserAction } from "../actions";
import { DebateEmailsSetting, DeleteAccountForm, ReadingSettingsForm } from "./forms";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">Settings</h1>
        <form action={signOut}>
          <Button variant="destructive">
            <LogOut size={16} aria-hidden /> Sign out
          </Button>
        </form>
      </div>
      <Link
        href="/profile/edit"
        className="bg-surface-2 hover:bg-wash flex min-h-11 items-center justify-between gap-3 rounded-2xl p-5 transition-colors"
      >
        <span>
          <span className="block font-bold">Edit your profile</span>
          <span className="text-muted block text-sm">Your name, bio, username and denomination</span>
        </span>
        <ChevronRight size={20} className="text-muted shrink-0" aria-hidden />
      </Link>
      <Card>
        <h2 className="mb-3 text-lg font-bold">Appearance</h2>
        <div className="grid gap-4">
          <ThemeToggle />
          <div className="grid gap-2">
            <h3 className="text-muted font-mono text-[0.6875rem] font-semibold tracking-wider uppercase">
              Text size
            </h3>
            <TextSizeSetting />
            <p className="text-muted text-sm">Makes everything bigger. Pages stay centred and wrap.</p>
          </div>
        </div>
      </Card>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <AccountSettings />
      </Suspense>
    </div>
  );
}

async function AccountSettings() {
  const viewer = await requireViewer();
  const { profile } = viewer;
  const supabase = await createClient();
  const { data: blocks } = await supabase
    .from("blocks")
    .select("blocked_id, profiles!blocks_blocked_id_fkey(username, display_name)")
    .eq("blocker_id", viewer.id);
  // null when debates are off for this person, so the card isn't there.
  const debateEmails = (await debatesEnabled()) ? (await supabase.rpc("my_debate_emails")).data : null;
  const readOnly = profile.is_demo;

  return (
    <>
      {readOnly && (
        <p className="bg-accent-soft rounded-2xl p-4 text-sm">
          You&apos;re using the shared demo account, so settings are read-only.
        </p>
      )}
      <Card>
        <h2 className="mb-4 text-lg font-bold">Reading</h2>
        <ReadingSettingsForm
          readOnly={readOnly}
          initial={{ timezone: profile.timezone, weeklyGoal: profile.weekly_goal }}
        />
      </Card>

      {debateEmails !== null && (
        <Card>
          <h2 className="mb-3 text-lg font-bold">Emails</h2>
          <DebateEmailsSetting readOnly={readOnly} initial={debateEmails} />
        </Card>
      )}

      <details className="group bg-surface-2 rounded-2xl">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl p-5 [&::-webkit-details-marker]:hidden">
          <h2 className="text-lg font-bold">
            Blocked people <span className="text-muted font-normal">({(blocks ?? []).length})</span>
          </h2>
          <ChevronDown
            size={20}
            aria-hidden
            className="text-muted shrink-0 transition-transform duration-300 group-open:rotate-180"
          />
        </summary>
        <div className="px-5 pb-5">
          {(blocks ?? []).length === 0 ? (
            <p className="text-muted text-sm">You haven&apos;t blocked anyone.</p>
          ) : (
            <ul className="divide-line divide-y">
              {(blocks ?? []).map((b) => (
                <li key={b.blocked_id} className="flex items-center justify-between py-2.5">
                  <span>
                    {b.profiles?.display_name} <span className="text-muted">@{b.profiles?.username}</span>
                  </span>
                  <ActionButton
                    variant="ghost"
                    action={unblockUserAction.bind(null, b.blocked_id)}
                    disabled={readOnly}
                  >
                    Unblock
                  </ActionButton>
                </li>
              ))}
            </ul>
          )}
        </div>
      </details>

      <Card className="border-danger/40">
        <h2 className="text-danger mb-1 text-lg font-bold">Delete account</h2>
        <p className="text-muted mb-4 text-sm">
          Permanently deletes your profile and check-ins. Your posts and comments stay up as &ldquo;Former
          user&rdquo;, so delete any you don&apos;t want to leave behind first. Groups you own are handed to
          another member (or deleted with their posts if you&apos;re the only one). This can&apos;t be undone.
        </p>
        <p className="text-muted mb-4 text-sm">
          Can&apos;t find a post, or it&apos;s in a group you&apos;ve left? Email <ContactLink /> before you
          delete your account and we&apos;ll remove it for you.
        </p>
        <DeleteAccountForm username={profile.username} readOnly={readOnly} />
      </Card>
    </>
  );
}
