import { DemoButton } from "@/app/(auth)/auth-forms";
import { LinkButton } from "@/components/ui";
import { Sweep } from "./Sweep";

/**
 * Each part rises in with a CSS animation (.lp-rise), so it plays before hydration and shows without
 * JavaScript; the global reduced-motion rule turns it off.
 */
const delay = (s: number) => ({ animationDelay: `${s}s` });

export function Hero({ demo }: { demo: boolean }) {
  return (
    <section className="mx-auto max-w-[64rem] px-4 pt-16 pb-16 text-center sm:px-8 sm:pt-24">
      <p className="lp-rise text-muted font-mono text-xs font-medium tracking-[0.16em]">
        A BIBLE-READING COMPANION
      </p>
      <h1
        style={delay(0.1)}
        className="lp-rise font-display mt-6 text-[clamp(3rem,7vw,6.2rem)] leading-none tracking-[-0.015em]"
      >
        Your Bible stays open. <Sweep delay={0.6}>We&apos;ll keep you company.</Sweep>
      </h1>
      <div style={delay(0.25)} className="lp-rise">
        <p className="text-muted mx-auto mt-7 max-w-xl text-lg sm:text-xl">
          Read your Bible whichever way you do. OneJoy records your streaks and reflections, and gathers your
          friends to talk about what you read.
        </p>
        <blockquote className="text-muted font-scripture mx-auto mt-6 max-w-[34rem] text-[1.02rem] leading-relaxed italic">
          <p>
            &ldquo;Let the word of Christ dwell in you richly, teaching and admonishing one another in all
            wisdom, singing psalms and hymns and spiritual songs, with thankfulness in your hearts to
            God.&rdquo;
          </p>
          <cite className="mt-2 block font-mono text-[0.72rem] font-medium tracking-[0.12em] not-italic">
            COLOSSIANS 3:16 · ESV
          </cite>
        </blockquote>
      </div>
      <div style={delay(0.4)} className="lp-rise mt-9 flex flex-wrap items-start justify-center gap-3">
        <LinkButton href="/sign-up" className="px-6 py-3 text-base">
          Get started
        </LinkButton>
        {demo && <DemoButton />}
      </div>
      <p className="text-muted mt-16 font-mono text-[0.7rem] font-medium tracking-[0.16em]">
        SCROLL THROUGH A DAY ↓
      </p>
    </section>
  );
}
