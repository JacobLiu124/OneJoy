import Link from "next/link";
import { ContactLink, LegalPage, Section } from "@/components/LegalPage";

export const metadata = { title: "Terms of use" };

export default function Terms() {
  return (
    <LegalPage title="Terms of use" updated="14 December 2026">
      <p>
        These terms are the agreement between you and OneJoy. By creating an account you agree to them and to
        our{" "}
        <Link className="text-accent underline" href="/privacy">
          privacy note
        </Link>
        . We&apos;ve kept them short and plain.
      </p>

      <Section title="Who runs OneJoy">
        <p>
          OneJoy is a free Bible-reading companion run by an individual based in New South Wales, Australia
          (&ldquo;we&rdquo;). You can reach us at <ContactLink />.
        </p>
      </Section>

      <Section title="Who can use it">
        <p>You must be 16 or older to create an account or use OneJoy.</p>
      </Section>

      <Section title="Your account">
        <p>
          Keep your password to yourself and use one you don&apos;t use anywhere else. You&apos;re responsible
          for what happens on your account. If you think someone else has got into it, reset your password and
          tell us.
        </p>
      </Section>

      <Section title="What you post">
        <p>
          What you write stays yours. By posting it, you let OneJoy store it and show it to the people
          it&apos;s meant for: your group, or everyone signed in if you post to a public group or the global
          thread. That permission ends when you delete the post. If you delete your account, posts, comments
          and debate points you leave up stay under the name &ldquo;Former user&rdquo;. A copy of a reported
          post or comment, or of anything reported in a debate, is kept with the report so moderation can be
          reviewed.
        </p>
        <p>Please don&apos;t post anything that:</p>
        <ul className="list-disc space-y-1 pl-6">
          <li>harasses, threatens or bullies anyone;</li>
          <li>attacks people for who they are, including their faith, race, sex or sexuality;</li>
          <li>is sexual, violent or graphic;</li>
          <li>is spam or advertising;</li>
          <li>pretends to be someone else;</li>
          <li>shares someone&apos;s private information without their permission;</li>
          <li>is illegal, or infringes someone else&apos;s rights;</li>
          <li>twists scripture to mislead or hurt people.</li>
        </ul>
      </Section>

      <Section title="Debates">
        <ul className="list-disc space-y-1 pl-6">
          <li>Once your team sends a point, it can&apos;t be edited or deleted.</li>
          <li>You can argue for a side you don&apos;t hold yourself. Argue with the case, not the person.</li>
          <li>A team can vote to remove one of its members.</li>
          <li>
            Site admins can restart a debate, take it back to an earlier point, close it, or take down all or
            part of it.
          </li>
          <li>
            Ruining debates on purpose can mean 30 days&apos; probation or a ban. Either way you leave the
            debates you&apos;re in and can only read.
          </li>
        </ul>
      </Section>

      <Section title="Moderation">
        <p>
          You can report a post, a comment or anything in a debate, and block people you don&apos;t want to
          hear from. Group owners and moderators, and we, may remove content or limit, suspend or close
          accounts that break these terms. We try to be fair, but we can&apos;t promise to catch everything.
        </p>
      </Section>

      <Section title="Scripture">
        <p>
          Bible text in the app is the New International Version (NIV), provided through YouVersion. The Holy
          Bible, New International Version® NIV® Copyright © 1973, 1978, 1984, 2011 by Biblica, Inc.® Used by
          permission. All rights reserved worldwide. The verse on the welcome page is from the English
          Standard Version (ESV). These translations belong to their publishers, and these terms give you no
          extra rights to them.
        </p>
      </Section>

      <Section title="The service">
        <p>
          OneJoy is free and provided &ldquo;as is&rdquo;. We may change, pause or stop it, and we can&apos;t
          promise it will always be available or free of mistakes. Nothing in these terms takes away rights
          you have under the Australian Consumer Law or other laws that can&apos;t be excluded.
        </p>
        <p>
          As far as the law allows, we aren&apos;t liable for indirect losses, or for losses caused by other
          people&apos;s posts or by services we rely on.
        </p>
      </Section>

      <Section title="Leaving">
        <p>
          You can stop using OneJoy at any time and delete your account in Settings. That removes your profile
          and check-ins. Your posts, comments and debate points stay up as &ldquo;Former user&rdquo;, as the
          privacy note explains.
        </p>
      </Section>

      <Section title="Changes">
        <p>
          If we change these terms, we&apos;ll update the date at the top and, for big changes, tell you in
          the app. If you keep using OneJoy after a change, the new terms apply.
        </p>
      </Section>

      <Section title="Law">
        <p>
          These terms are governed by the law of New South Wales, Australia, and its courts can hear any
          dispute. If you live elsewhere, you keep any protections your own country&apos;s law gives you.
        </p>
      </Section>
    </LegalPage>
  );
}
