"use client";

import { BookMarked, BookOpen, Settings, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

// `tab` is the thumb-index label printed on the desktop sidebar, like the book tabs on a Bible's edge.
// `short` fits the phone's bottom bar.
const NAV = [
  { href: "/today", label: "Today", short: "Today", tab: "TDY", Icon: BookOpen },
  { href: "/bible", label: "Your Bible", short: "Bible", tab: "BIB", Icon: BookMarked },
  { href: "/groups", label: "Groups", short: "Groups", tab: "GRP", Icon: Users },
  { href: "/profile", label: "Profile", short: "Profile", tab: "PRF", Icon: UserRound },
  { href: "/settings", label: "Settings", short: "Settings", tab: "SET", Icon: Settings },
];

const isActive = (path: string, href: string) => path === href || path.startsWith(href + "/");

/** Desktop: the yellow thumb-index. The current page is a paper-coloured tab cut into the rail. */
function SideLinks({ path }: { path: string }) {
  return (
    <nav className="grid gap-1" aria-label="Main">
      {NAV.map(({ href, label, tab }) => (
        <Link
          key={href}
          href={href}
          title={label}
          aria-current={isActive(path, href) ? "page" : undefined}
          className="hover:bg-rail-hover aria-[current=page]:bg-tab flex min-h-11 items-center gap-3 rounded-l-xl py-2.5 pr-3 pl-4 text-[0.9375rem] transition-colors aria-[current=page]:font-semibold aria-[current=page]:shadow-[inset_3px_0_0_var(--ink)] dark:aria-[current=page]:shadow-[inset_3px_0_0_var(--y-500)]"
        >
          <span aria-hidden className="w-8 font-mono text-[0.625rem] font-semibold tracking-wider opacity-65">
            {tab}
          </span>
          <span className="rail-collapsed:sr-only">{label}</span>
        </Link>
      ))}
    </nav>
  );
}

function TopLinks({ path }: { path: string }) {
  return (
    <nav className="hidden gap-1 sm:flex" aria-label="Main">
      {NAV.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(path, href) ? "page" : undefined}
          className="text-muted hover:text-ink hover:bg-wash aria-[current=page]:bg-soft aria-[current=page]:text-ink rounded-lg px-3 py-1.5 text-sm font-medium"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

function BottomLinks({ path }: { path: string }) {
  return (
    <nav aria-label="Main" className="border-line bg-bg fixed inset-x-0 bottom-0 z-20 border-t sm:hidden">
      <div className="mx-auto grid max-w-md grid-cols-5">
        {NAV.map(({ href, short, Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(path, href) ? "page" : undefined}
            // Labels grow with the text size until they'd touch their neighbours, then stop.
            className="text-muted aria-[current=page]:text-ink flex min-w-0 flex-col items-center gap-1 px-0.5 py-2.5 text-[min(0.75rem,2.9vw)] font-medium"
          >
            <span className="[[aria-current=page]>&]:bg-sun-500 [[aria-current=page]>&]:text-mark-ink rounded-full px-3 py-0.5">
              <Icon size={20} strokeWidth={2} aria-hidden />
            </span>
            {short}
          </Link>
        ))}
      </div>
    </nav>
  );
}

function SideActive() {
  return <SideLinks path={usePathname()} />;
}
function TopActive() {
  return <TopLinks path={usePathname()} />;
}
function BottomActive() {
  return <BottomLinks path={usePathname()} />;
}

// The current URL is only known at request time, so the active highlight streams in;
// the same links render without a highlight until then.
export function SideNav() {
  return (
    <Suspense fallback={<SideLinks path="" />}>
      <SideActive />
    </Suspense>
  );
}

export function TopNav() {
  return (
    <Suspense fallback={<TopLinks path="" />}>
      <TopActive />
    </Suspense>
  );
}

export function BottomNav() {
  return (
    <Suspense fallback={<BottomLinks path="" />}>
      <BottomActive />
    </Suspense>
  );
}
