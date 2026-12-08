"use client";

import { useInView } from "motion/react";
import { useRef } from "react";
import { LinkButton } from "@/components/ui";
import { NativitySvg } from "./NativitySvg";
import { Sweep } from "./Sweep";

/** The close: the nativity under the OneJoy star, and Nehemiah 8:10. Plays each time it's reached. */
export function Night() {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { amount: 0.3 });
  return (
    <section
      ref={ref}
      aria-labelledby="joy"
      className={`lp-night overflow-x-clip pt-24 pb-36 text-center transition-colors duration-500 ${inView ? "in" : ""}`}
    >
      <NativitySvg />
      <h2
        id="joy"
        className="font-display mx-auto mt-12 max-w-[52rem] px-8 text-[clamp(2.8rem,6vw,5.4rem)] leading-[1.02]"
      >
        The <Sweep delay={1.8}>joy</Sweep> of the LORD is your strength.
      </h2>
      <p className="text-muted dark:text-sun-500 mt-6 font-mono text-xs font-medium tracking-[0.16em]">
        NEHEMIAH 8:10
      </p>
      <div className="mt-9 flex justify-center">
        <LinkButton href="/sign-up" className="px-6 py-3 text-base">
          Get started
        </LinkButton>
      </div>
    </section>
  );
}
