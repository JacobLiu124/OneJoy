import Link from "next/link";
import { ContactLink, LegalPage, Section } from "@/components/LegalPage";

export const metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <LegalPage title="Privacy note" updated="14 December 2026">
      <p>
        OneJoy is a small, free project. This note says what we keep about you, why, who helps us run it, and
        what you can ask us to do. It goes with our{" "}
        <Link className="text-accent underline" href="/terms">
          terms of use
        </Link>
        .
      </p>

      <Section title="Who is responsible">
        <p>
          OneJoy is run by an individual based in New South Wales, Australia. For anything about your data,
          email <ContactLink />.
        </p>
      </Section>

      <Section title="Who can use it">
        <p>You must be 16 or older to use OneJoy.</p>
      </Section>

      <Section title="What we keep">
        <ul className="list-disc space-y-1 pl-6">
          <li>Your email, name, username and timezone, and your denomination if you choose to add it.</li>
          <li>Your weekly goal, the days you log your reading and what you say you read.</li>
          <li>What you post and comment, your reactions, groups you join and people you block.</li>
          <li>
            Debates you start or join: your points, comments and votes, and your team&apos;s drafts until the
            debate moves on.
          </li>
          <li>
            A list of which debate reminders we emailed you, for 30 days, and whether you&apos;ve turned them
            off.
          </li>
          <li>
            Reports you make or that are made about your posts or debates, and moderation records, including
            any probation or ban.
          </li>
          <li>
            Technical logs our hosting and database providers keep for security and to fix problems, such as
            your IP address, browser and the time of a request.
          </li>
        </ul>
        <p>
          Passwords are handled by our sign-in provider, Supabase Auth, which stores only a scrambled (hashed)
          version. We never store or send your password anywhere else.
        </p>
      </Section>

      <Section title="Why we keep it">
        <p>
          To run your account and the features you use, to keep OneJoy safe and to deal with reports. Under
          the EU and UK GDPR, our reasons are providing the service you asked for (contract) and keeping it
          secure (legitimate interests).
        </p>
      </Section>

      <Section title="Who can see what">
        <p>
          Posts in private groups are visible only to members of that group. Posts in public groups and the
          global thread are visible to anyone signed in. Nothing is visible to people who aren&apos;t signed
          in.
        </p>
        <p>
          Debates are visible to anyone signed in, unless the person who started one made it hidden. A hidden
          debate is visible only to the people in it or invited to it. Site admins who aren&apos;t in it can
          open it only while a report about it is open. Drafts and votes to remove a teammate are visible only
          to your team. If a team removes someone, site admins see who and why, unless the debate is hidden.
        </p>
      </Section>

      <Section title="Who helps us run OneJoy">
        <ul className="list-disc space-y-1 pl-6">
          <li>
            <strong className="text-ink">Supabase</strong> runs our database and sign-in. Your data is stored
            in Tokyo, Japan.
          </li>
          <li>
            <strong className="text-ink">Vercel</strong> hosts the website.
          </li>
          <li>
            <strong className="text-ink">Google</strong> (Gmail) sends our emails: sign-up confirmation,
            password reset, and reminders when your team is running out of time in a debate. You can turn
            those off in Settings.
          </li>
          <li>
            <strong className="text-ink">YouVersion</strong> provides the Bible text. When we check a verse,
            our server sends YouVersion only the verse reference. When you open a passage card, your browser
            loads it from YouVersion directly, so YouVersion sees your IP address and stores an installation
            ID in your browser. See{" "}
            <a
              className="text-accent underline"
              href="https://www.youversion.com/privacy-policy"
              rel="noopener noreferrer"
              target="_blank"
            >
              YouVersion&apos;s privacy policy
            </a>
            .
          </li>
        </ul>
        <p>
          These services may store or process data outside your country. We don&apos;t sell your data, show
          ads or share it with anyone else, unless the law requires us to.
        </p>
      </Section>

      <Section title="Cookies and storage in your browser">
        <ul className="list-disc space-y-1 pl-6">
          <li>A sign-in cookie that keeps you signed in. OneJoy can&apos;t work without it.</li>
          <li>Your light or dark theme, text size and sidebar choice, saved on your device.</li>
          <li>YouVersion&apos;s installation ID, described above, when you open a passage card.</li>
        </ul>
        <p>OneJoy has no analytics, advertising or tracking cookies.</p>
      </Section>

      <Section title="How long we keep it">
        <p>
          Until you delete your account. Deleting your account (in Settings) removes your profile and
          check-ins. Your posts, comments and debate points stay up, with your name changed to &ldquo;Former
          user&rdquo;. Delete any posts and comments you don&apos;t want to leave behind first. Debate points
          can&apos;t be deleted once they&apos;re sent, but you can email us about one. If you can&apos;t find
          one, or it&apos;s in a group you&apos;ve left, email us before you delete your account. If
          you&apos;ve already left, email <ContactLink /> with which ones are yours and we&apos;ll remove
          them. Reports and moderation records are kept so moderation decisions can be reviewed: they keep the
          usernames involved and a copy of the reported text, even after the post or account is deleted.
          Providers&apos; technical logs are kept for a limited time under their own policies.
        </p>
      </Section>

      <Section title="Your rights">
        <p>
          You can ask to see, correct or get a copy of your data, object to how we use it, or have it deleted.
          Most of this you can do yourself in Settings; for the rest, email <ContactLink />. We&apos;ll reply
          within a month.
        </p>
        <p>
          If you&apos;re unhappy with how we handle your data, you can complain to your local regulator: the
          Office of the Australian Information Commissioner (OAIC) in Australia, or your national data
          protection authority in the EU or UK.
        </p>
      </Section>

      <Section title="Changes">
        <p>
          If we change this note, we&apos;ll update the date at the top, and tell you in the app for big
          changes.
        </p>
      </Section>
    </LegalPage>
  );
}
