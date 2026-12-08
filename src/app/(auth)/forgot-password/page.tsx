import { Suspense } from "react";
import { Card } from "@/components/ui";
import { ForgotPasswordForm } from "../auth-forms";

export const metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <Card>
      <h1 className="mb-4 text-2xl font-bold">Reset your password</h1>
      <Suspense>
        <ForgotPasswordForm />
      </Suspense>
    </Card>
  );
}
