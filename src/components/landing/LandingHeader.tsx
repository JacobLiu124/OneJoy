import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LinkButton } from "@/components/ui";

export function LandingHeader() {
  return (
    <header className="mx-auto flex w-full max-w-[76rem] items-center justify-between gap-3 px-4 py-5 sm:px-8">
      {/* The logo's star is ink in light mode, like the wordmark, and yellow in dark. */}
      <Logo className="text-[1.35rem]" starClassName="fill-ink dark:fill-sun-500" />
      <div className="flex items-center gap-2">
        <ThemeToggle variant="icon" />
        <LinkButton href="/sign-in" variant="secondary" className="border-sun-500 border-[1.5px]">
          Sign in
        </LinkButton>
      </div>
    </header>
  );
}
