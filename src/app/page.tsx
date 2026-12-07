import type { Metadata } from "next";
import "@/components/landing/landing.css";
import { Day } from "@/components/landing/Day";
import { Faq } from "@/components/landing/Faq";
import { Hero } from "@/components/landing/Hero";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { Night } from "@/components/landing/Night";
import { StarJourney } from "@/components/landing/StarJourney";

const title = "OneJoy · A Bible-reading companion";

export const metadata: Metadata = {
  title: { absolute: title },
  description:
    "Read your Bible whichever way you do. OneJoy records your streaks and reflections, and gathers your friends to talk about what you read.",
  openGraph: {
    type: "website",
    title,
    description:
      "Your Bible stays open. OneJoy keeps you company: streaks, reflections and friends to read with.",
  },
};

/** The landing page, "One Day": one reading day told by scroll, ending at the manger. */
export default function Landing() {
  const demo = Boolean(process.env.DEMO_EMAIL && process.env.DEMO_PASSWORD);
  return (
    <>
      <LandingHeader />
      <main className="flex-1">
        <Hero demo={demo} />
        <Day />
        <Night />
        <Faq />
      </main>
      <LandingFooter />
      <StarJourney />
    </>
  );
}
