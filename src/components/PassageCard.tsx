"use client";

import { BibleCard, YouVersionProvider } from "@youversion/platform-react-ui";
import { NIV_VERSION_ID } from "@/lib/quotes";

/** YouVersion's own NIV card for one passage, in OneJoy's light or dark mode. Loaded on first open. */
export default function PassageCard({ id }: { id: string }) {
  const appKey = process.env.NEXT_PUBLIC_YOUVERSION_APP_KEY;
  if (!appKey) return <p className="text-muted p-4 text-sm">The Bible card isn&rsquo;t set up.</p>;
  const theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  return (
    <YouVersionProvider appKey={appKey} theme={theme} permittedVersionIds={[NIV_VERSION_ID]}>
      <BibleCard reference={id} versionId={NIV_VERSION_ID} showVersionPicker={false} background={theme} />
    </YouVersionProvider>
  );
}
