import { notFound } from "next/navigation";
import { e2eThrowEnabled } from "@/lib/site";

/** Crashes on purpose so e2e can check the error page. A 404 unless e2eThrowEnabled(). */
export default function E2EThrow() {
  if (!e2eThrowEnabled()) notFound();
  throw new Error("e2e-boom");
}
