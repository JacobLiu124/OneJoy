import Link from "next/link";

// The eight-point star from the OneJoy logo: four long rays and four shorter diagonals.
const STAR =
  "50,1 51.6,46.1 73.3,26.7 53.9,48.4 99,50 53.9,51.6 73.3,73.3 51.6,53.9 50,99 48.4,53.9 26.7,73.3 46.1,51.6 1,50 46.1,48.4 26.7,26.7 48.4,46.1";

export function Star({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className}>
      <polygon points={STAR} />
    </svg>
  );
}

/**
 * The star and the wordmark. On yellow (the sidebar, the landing badge) the star is white like the
 * logo; elsewhere pass `starClassName` to colour it.
 */
export function Logo({
  href = "/",
  className = "",
  starClassName = "fill-sun-500",
  wordClassName = "",
}: {
  href?: string;
  className?: string;
  starClassName?: string;
  wordClassName?: string;
}) {
  return (
    <Link href={href} className={`font-display inline-flex items-center gap-2 leading-none ${className}`}>
      <Star className={`-my-2 size-[1.6em] shrink-0 ${starClassName}`} />
      <span className={wordClassName}>OneJoy</span>
    </Link>
  );
}
