import Link from "next/link";

export function LandingFooter() {
  return (
    // Extra room on the right on desktop, clear of the star indicator's manger.
    <footer className="border-line text-muted mx-auto flex w-full max-w-[76rem] flex-wrap justify-between gap-4 border-t px-4 pt-6 pb-20 font-mono text-[0.72rem] font-medium min-[861px]:pr-14 sm:px-8">
      <span>ONEJOY · A BIBLE-READING COMPANION</span>
      <span>
        Scripture from the NIV via YouVersion ·{" "}
        <Link href="/privacy" className="underline">
          Privacy
        </Link>{" "}
        ·{" "}
        <Link href="/terms" className="underline">
          Terms
        </Link>
      </span>
    </footer>
  );
}
