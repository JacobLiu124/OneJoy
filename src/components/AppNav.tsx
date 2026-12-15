"use client";

import { BookMarked, BookOpen, Scale, Settings, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { type InboxCount, useInboxCount } from "@/components/inbox-count";
import { cx } from "@/components/ui";

// `tab` is the thumb-index label printed on the desktop sidebar, like the book tabs on a Bible's edge.
// `short` fits the phone's bottom bar.
const NAV = [
  { href: "/today", label: "Today", short: "Today", tab: "TDY", Icon: BookOpen },
  { href: "/bible", label: "Your Bible", short: "Bible", tab: "BIB", Icon: BookMarked },
  { href: "/groups", label: "Groups", short: "Groups", tab: "GRP", Icon: Users },
  { href: "/profile", label: "Profile", short: "Profile", tab: "PRF", Icon: UserRound },
  { href: "/settings", label: "Settings", short: "Settings", tab: "SET", Icon: Settings },
];

const DEBATES = { href: "/debates", label: "Debates", short: "Debates", tab: "DBT", Icon: Scale };
const WITH_DEBATES = [...NAV.slice(0, 3), DEBATES, ...NAV.slice(3)];

/** `debates`: whether this person has the Debates tab. `inbox`: how much is waiting on Today. */
type NavProps = { debates: boolean; inbox: InboxCount };
type LinksProps = NavProps & { path: string };

const isActive = (path: string, href: string) => path === href || path.startsWith(href + "/");

/** Phones and tablets have room for five: with Debates there, Settings moves onto the Profile page. */
const compactNav = (debates: boolean) => (debates ? WITH_DEBATES.slice(0, 5) : NAV);
const isCompactActive = (path: string, href: string, debates: boolean) =>
  isActive(path, href) || (debates && href === "/profile" && isActive(path, "/settings"));

/** How many things are waiting, on the Today tab. */
function Waiting({ n, className }: { n: number; className?: string }) {
  if (!n) return null;
  return (
    <span
      className={cx(
        "dark:bg-sun-500 dark:text-mark-ink grid min-w-[1.375rem] place-items-center rounded-full bg-[#14213d] px-1.5 py-[0.3125rem] text-xs leading-none font-semibold text-white tabular-nums",
        className,
      )}
    >
      <span aria-hidden>{n > 99 ? "99+" : n}</span>
      <span className="sr-only">, {n} waiting</span>
    </span>
  );
}

/** Desktop: the yellow thumb-index. The current page is a paper-coloured tab cut into the rail. */
function SideLinks({ path, debates, inbox }: LinksProps) {
  const waiting = useInboxCount(inbox);
  return (
    <nav className="grid gap-1" aria-label="Main">
      {(debates ? WITH_DEBATES : NAV).map(({ href, label, tab }) => (
        <Link
          key={href}
          href={href}
          title={label}
          aria-current={isActive(path, href) ? "page" : undefined}
          className="hover:bg-rail-hover aria-[current=page]:bg-tab relative flex min-h-11 items-center gap-3 rounded-l-xl py-2.5 pr-3 pl-4 text-[0.9375rem] transition-colors aria-[current=page]:font-semibold aria-[current=page]:shadow-[inset_3px_0_0_var(--ink)] dark:aria-[current=page]:shadow-[inset_3px_0_0_var(--y-500)]"
        >
          <span aria-hidden className="w-8 font-mono text-[0.625rem] font-semibold tracking-wider opacity-65">
            {tab}
          </span>
          <span className="rail-collapsed:sr-only">{label}</span>
          {href === "/today" && (
            <Waiting
              n={waiting}
              className="rail-collapsed:absolute rail-collapsed:top-0.5 rail-collapsed:right-1.5 ml-auto"
            />
          )}
        </Link>
      ))}
    </nav>
  );
}

function TopLinks({ path, debates, inbox }: LinksProps) {
  const waiting = useInboxCount(inbox);
  return (
    <nav className="hidden min-w-0 flex-wrap gap-1 sm:flex" aria-label="Main">
      {compactNav(debates).map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={isCompactActive(path, href, debates) ? "page" : undefined}
          className="text-muted hover:text-ink hover:bg-wash aria-[current=page]:bg-soft aria-[current=page]:text-ink inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium whitespace-nowrap md:px-3"
        >
          {label}
          {href === "/today" && <Waiting n={waiting} />}
        </Link>
      ))}
    </nav>
  );
}

function BottomLinks({ path, debates, inbox }: LinksProps) {
  const waiting = useInboxCount(inbox);
  return (
    <nav aria-label="Main" className="border-line bg-bg fixed inset-x-0 bottom-0 z-20 border-t sm:hidden">
      <div className="mx-auto grid max-w-md grid-cols-5">
        {compactNav(debates).map(({ href, short, Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isCompactActive(path, href, debates) ? "page" : undefined}
            // Labels grow with the text size until they'd touch their neighbours, then stop.
            className="text-muted aria-[current=page]:text-ink relative flex min-w-0 flex-col items-center gap-1 px-0.5 py-2.5 text-[min(0.75rem,2.9vw)] font-medium"
          >
            <span className="[[aria-current=page]>&]:bg-sun-500 [[aria-current=page]>&]:text-mark-ink rounded-full px-3 py-0.5">
              <Icon size={20} strokeWidth={2} aria-hidden />
            </span>
            {short}
            {href === "/today" && (
              <Waiting n={waiting} className="ring-bg absolute top-1 left-[54%] ring-2" />
            )}
          </Link>
        ))}
      </div>
    </nav>
  );
}

function SideActive(props: NavProps) {
  return <SideLinks path={usePathname()} {...props} />;
}
function TopActive(props: NavProps) {
  return <TopLinks path={usePathname()} {...props} />;
}
function BottomActive(props: NavProps) {
  return <BottomLinks path={usePathname()} {...props} />;
}

// The current URL is only known at request time, so the active highlight streams in;
// the same links render without a highlight until then.
export function SideNav(props: NavProps) {
  return (
    <Suspense fallback={<SideLinks path="" {...props} />}>
      <SideActive {...props} />
    </Suspense>
  );
}

export function TopNav(props: NavProps) {
  return (
    <Suspense fallback={<TopLinks path="" {...props} />}>
      <TopActive {...props} />
    </Suspense>
  );
}

export function BottomNav(props: NavProps) {
  return (
    <Suspense fallback={<BottomLinks path="" {...props} />}>
      <BottomActive {...props} />
    </Suspense>
  );
}
