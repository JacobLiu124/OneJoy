import { notFound } from "next/navigation";

/** Crashes on purpose so e2e can check the error page. A 404 anywhere E2E_THROW isn't "1". */
export default function E2EThrow() {
  if (process.env.E2E_THROW !== "1") notFound();
  throw new Error("e2e-boom");
}
