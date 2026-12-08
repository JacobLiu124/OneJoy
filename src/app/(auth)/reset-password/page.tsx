import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Card } from "@/components/ui";
import { EXPIRED_MESSAGE, isRecoverySession } from "@/lib/recovery";
import { createClient } from "@/lib/supabase/server";
import { ResetPasswordForm } from "../auth-forms";

export const metadata = { title: "Choose a new password" };

/** Only a session that came from the reset link gets the form; anyone else is sent for a new link. */
async function ResetOrExpired() {
  // Both the session check and the 15-minute window read the clock, so this runs at request time.
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const { data: user } = data?.claims ? await supabase.auth.getUser() : { data: null };
  if (isRecoverySession(data?.claims, user?.user?.recovery_sent_at)) return <ResetPasswordForm />;
  return (
    <div className="space-y-4">
      <p role="status">{EXPIRED_MESSAGE}</p>
      <Link className="text-accent underline" href="/forgot-password">
        Get a new link
      </Link>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Card>
      <h1 className="mb-4 text-2xl font-bold">Choose a new password</h1>
      <Suspense>
        <ResetOrExpired />
      </Suspense>
    </Card>
  );
}
