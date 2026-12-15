# Debates and the Inbox

Date: 2026-12-14. Issue: #3. Status: approved by Jacob, mockups included.

Items marked **(call)** are the builder's choices, not Jacob's. Everything else in "How it works" was
decided by Jacob.

## Intent

A place to debate questions Christians disagree on, in a proper format: two sides, set rounds, a clock,
and closing statements. "It's important to listen to people in a debate and understand them." The format
makes each side answer the other, and closing statements ask people to say something kind about the other
side and what they learned.

The Inbox comes with it: a turn lasts 12 or 24 hours and missing one loses the debate, so people need one
place that says "it's your turn".

## Goals

- Two-sided, formatted debates with a fixed beginning and end.
- Public debates anyone can take part in, and private ones by invitation.
- Trolls can be stopped while a debate is running.
- Closed debates stay readable.
- An Inbox on the Today page.

## Non-goals

- Choosing a winner by votes, scores or points.
- Reopening a closed debate. Someone who wants to continue starts a new one with their own title.
- Replies to readers' comments.
- Typing in the draft together at the same moment, or points appearing without a refresh. Can come later.
- Phone push notifications.
- Debates inside groups.
- Reading debates without an account. "Public" means anyone signed in, as with public groups.

## Anti-goals

- A troll teammate being able to wreck a team's argument. (A one-person side has no teammates to check it,
  so there it's down to reports and admins.)
- A hidden private debate leaking to anyone outside it, including in search, the Inbox or similar debates.
- A rule that only the website enforces and a direct API call could skip.
- Anything that costs money. Free plans only.

## Constraints

- Rules live in the database, as in ADR 0002: no direct table access, reads through views, writes through
  checked functions, each rule covered by a pgTAP test.
- The Supabase secret key never goes in git, chat or Vercel.
- Migrations reach the live database when a PR merges to main.
- Scripture quotes are NIV through YouVersion's card. No Bible text is stored.
- Works in light and dark, on phone and desktop, and at every text size.
- Checked on 2026-12-14: the live project is on Supabase's free plan, and `pg_cron`, `pg_net` and
  `pg_trgm` are available on it but not yet switched on. Vercel's free plan only runs timers once a day.

## Approaches considered

- **A. Reuse group posts.** A debate is a special post and points are comments. Least new work, but posts
  and comments can be edited, are capped at 1,000 characters, and have no teams, turns or clock.
- **B. Its own section (chosen by Jacob).** A Debates tab with its own tables, and the rules in the
  database. More to build, but the rules are solid.
- **C. B plus live updates.** Teammates type together and points appear live. The hardest part to get
  right, for turns that last 12 to 24 hours. Can be added to B later.

## How it works

### Starting a debate

The owner sets:

| Setting     | Choices                                                                            |
| ----------- | ---------------------------------------------------------------------------------- |
| Statement   | A claim people can be for or against, up to 150 characters **(call)**              |
| Background  | Optional, up to 150 words **(call)**                                               |
| Their side  | Affirmative or Negative                                                            |
| Team size   | 1 to 4 per side, the same limit for both (8 people at most)                        |
| Start       | 1 to 7 days from now                                                               |
| Turn length | 12 or 24 hours                                                                     |
| Who joins   | Public, or private (only invited people)                                           |
| Who reads   | Private only: visible to everyone signed in, or hidden                             |
| Call out    | Optional: name people for their own team, and one person to captain the other side |

- While they type the statement, we list up to five similar debates, open or closed. They can always
  create theirs anyway: people like to argue over fine points and specific verses. Hidden debates are never
  listed.
- The statement and settings can't be changed afterwards **(call)**. The owner can cancel until the debate
  starts, and a cancelled debate disappears from the list.
- A person can be in at most three unfinished debates at once.

### Joining

- The owner captains their own side. The other side's captain spot can be **reserved** by calling someone out.
- **Called out:** their name shows publicly as called out, and they must accept to be in. If they decline, the
  spot simply shows as open. Nobody can call out someone who has blocked them. The owner can withdraw a
  call-out at any time **(call)**.
- **Joining a public debate:** anyone can ask to join either side with a sentence on why, and joins as a
  **member**. That side's captain accepts or declines them. While the other side has no captain, the owner
  does this **(call)**, so whoever ends up as captain has been checked. The debate shows how many people the
  owner declined for the other side.
- **Who captains the other side:** the called-out person, if they accept before the start. Otherwise one of
  that side's members is picked at random at the start time.
- A called-out person who hasn't answered doesn't hold a seat **(call)**. If the owner accepts someone into
  the last seat, the call-out is withdrawn, and the owner is told so first.
- Captains can also call out teammates for open seats.
- **Private:** the owner invites people by username to either side. Invited people are trusted, so there is
  no approval step. There is no shareable link, because a link can be passed to anyone.
- Sides don't have to be the same size. People can leave freely before the start.
- Nobody can join once the debate has started.
- **At the start time,** if either side is empty the debate closes with "Nobody took the other side."

### Rounds and the clock

```
Round 1   Affirmative, then Negative
Round 2   Affirmative, then Negative
Round 3   Affirmative, then Negative
Closing   both sides, same clock
Closed
```

- The first turn starts at the start time. Each turn lasts the chosen 12 or 24 hours. Sending a point ends
  the turn and starts the other side's clock straight away.
- A debate lasts at most 3½ days with 12-hour turns, or 7 days with 24-hour turns.
- A point is up to 500 words. `@john3:16` quotes work in points and closing statements. A sent point can't
  be edited.
- **Missed turn:** the debate closes with "The negative team did not respond. The debate goes to the
  affirmative team." (or the reverse).
- **Closing statements:** up to 500 words each, with a prompt to say something kind about the other side and
  what they learned. Both appear at the moment the second one is sent. If one never comes, the other
  appears when the time runs out and the missing one is left blank. A missing closing statement never loses
  the debate.
- **Result:** a debate that reaches closing statements ends with no winner.
- A closed debate is read-only for good: no new points, comments or turns, and no rollback. It can still be
  reported, admins can still take down text that breaks the rules, and readers can still delete their own
  comments **(call)**. Closing statements need this, because they only appear once the debate closes.

### The team draft

- Each side has a private draft for its current turn. Only that team can see it.
- One person edits at a time, and teammates see the latest saved version. The lock lets go after five
  minutes without typing **(call)**.
- The writer marks the draft **Ready**, and a different teammate approves it, which sends it. Any edit clears
  Ready.
- **With 3 hours left,** the captain can send the draft alone, so the team doesn't time out waiting for
  approval. A one-person team always sends alone.
- Earlier saved versions of the draft are kept until the turn ends, so a wiped draft can be restored
  **(call)**.
- A sent point shows the team, who wrote it and who approved it **(call)**.

### Readers

- Anyone who can read a public or visible debate and isn't in it can leave **one comment on each point**, up to
  100 words, with no replies. Comments sit under the point they're about, for either side, and are always
  folded away until someone opens them (Jacob, after trying it built in).
- Comments stay open on every point until the debate closes, so the answer gets as fair a hearing as the
  point before it **(call)**. Closing statements don't take comments **(call)**.
- A comment can be deleted but not edited, and deleting doesn't give that point's comment back **(call)**.
- People on a team can't comment on their own debate **(call)**.
- Hidden debates have no readers and no comments.

### Trolls

We don't try to check what someone really believes. Arguing a side you don't hold is a normal part of
formal debate, so only behaviour counts.

- **Team vote:** only the captain can start a vote to remove a teammate, with a reason. It passes when more
  than half of the team, not counting the person voted on, says yes. On a team of two the captain decides
  alone. The removed person loses the draft straight away, can't rejoin, and can only read that debate.
- **Admin review:** in public and visible debates, every removal goes to the Moderation page. If a site
  admin agrees it was trolling, the person gets **30 days of probation**: they can read debates but not start, join or comment on them. For serious cases the admin can **ban** them from debates instead, with the same limits until an admin lifts it. They're also taken off any team they're on **(call)**. If the admin disagrees, the removal stands and
  there's no penalty.
- **Probation from a report (call):** an admin can also give probation or a ban directly from a report, to anyone in
  or commenting on a debate. This covers captains, one-person sides, commenters and reported hidden debates,
  which a team vote can't.
- **Troll captains:** teammates can't vote out their captain, since captains are checked before they get the spot. Anyone in the debate can report them, which flags it to the site admins. An admin can then restart the debate or close it with "The debate did not finish.", and suspend or ban the captain depending on how serious it was.
- **Restart:** every point and comment is taken down and Round 1 starts again with a fresh turn. It only works while the debate is running and both sides still have someone on them **(call)**; otherwise the admin closes it.
- **Rollback:** while a debate is running, an admin can pick a point. That point and everything after it is
  taken down, and that side gets a fresh, full turn. Both teams are told. Removed points stay in the
  moderation log. Closed debates can't be rolled back. Readers' comments follow the points **(call)**: comments
  on a point that was taken down go too, and those readers can comment on the one that replaces it.
- **Other admin tools (call):** take down a single point, closing statement or comment without changing the
  turn, or take down a whole debate whose statement breaks the rules.
- **Reporting:** anyone who can read a debate can report its statement, a point, a closing statement or a
  comment.
- **Existing site-wide bans and mutes apply here too (call).** A banned person is treated as on probation for
  as long as the ban lasts. A muted person can't start, join or comment, but can finish debates they're in.
- **Hidden private debates are closed to site admins** unless someone in the debate reports it. The report
  opens that one debate to them until the report is resolved.
- **Deleting for good:** after a report, an admin can permanently delete a comment, a point, a closing
  statement or a whole closed debate. As the privacy page already says, the copy of the reported text stays
  with the report so the decision can be reviewed.
- An admin can moderate any debate, including one they're in (Jacob). Only a report about the admin personally
  goes to another admin **(call)**.

### When people leave

- People can leave a running debate at any time. They can't rejoin or comment on it, and it stops counting towards their
  three.
- If a captain leaves, is put on probation or deletes their account, the longest-standing teammate becomes
  captain. If the owner does so before the start, the debate is cancelled.
- If a side has nobody left during a debate, its turn runs out as normal and the other side wins. If
  both sides are empty, the debate closes with no winner.
- If someone deletes their account, they're removed from their teams. Their sent points and their comments on debates stay, and show "Former user".
- **The same goes for posts everywhere in OneJoy:** when someone deletes their account, their group and global
  posts and comments stay up, and their name changes to "Former user". Today these are deleted with the
  account, so this is its own small PR and goes live separately from debates. It includes:
  - the privacy page, the terms and the delete button in Settings saying so, with a reminder to delete anything
    they don't want to leave behind first **(call)**
  - people who had blocked them still not seeing their posts **(call)**
  - former users' posts still being reportable and removable **(call)**
  - a group that is deleted because its only member left still taking its posts with it, as today **(call)**

### Blocking **(call)**

Points always show, or the debate would make no sense. Comments from someone you blocked are hidden, as they
are everywhere else. Someone you blocked can't ask to join a side you captain.

### The Inbox

- It's a popup opened from an icon on the Today page, so it doesn't crowd the page (Jacob, after trying it
  built in). The count of unread items shows on the icon and the Today tab. Two sections swap at the top:
  Needs you and Updates.
- **An inbox icon sits at the top right of Today** (Jacob, after seeing the mockups). When something is
  waiting it lights up yellow with the count, a letter drops into the tray, and it glows three times, then
  stays lit **(call)**. With nothing waiting it's a quiet outline. It doesn't move for people whose device asks for less motion.
- **Needs you** opens first, unless there's only news **(call)**: your side's turn, a draft to approve, a call-out or invite, a request to join,
  a removal vote. An item leaves once it's done or no longer applies, including when a teammate did it.
- **Updates**, marked read once looked at: a debate started, a new point, a result, a rollback, a decision on your request.
- Today's information notices (such as a denomination review result) move into Updates. Moderator warnings
  stay as the red banner people must acknowledge **(call)**.
- Read updates are deleted after 30 days **(call)**.

### Reminder email

- The Inbox is the first reminder. An email goes out only when 3 hours are left and the side hasn't sent its
  point, to everyone on that team, once per turn. Closing statements get one too **(call)**, though missing
  one costs nothing.
- The email names the debate, says when time runs out in the reader's own timezone, and links to it. It uses
  the same look as the sign-up and reset emails. It never includes the draft.
- People can turn these emails off in Settings **(call)**.

### Pages

```
Debates                                  [ Start a debate ]
Open to join · Running · Closed · Mine

Infants should be baptised.
Starts Thu 6 PM · Affirmative 2/3 · Negative 0/3
```

```
Infants should be baptised.                    Public · Running
Round 2 of 3 · Negative's turn · 7h 20m left

AFFIRMATIVE  Ruth (captain), Sam     NEGATIVE  Grace (captain)

Round 1
  Affirmative   Whole households were baptised in Acts 16...
                2 comments
  Negative      Acts doesn't say there were infants...
                1 comment
```

- On a phone the bottom bar already has five tabs. Debates takes Settings' place there, and Settings moves
  to a button on the Profile page. Desktop shows both.
- The layout must suit a 500-word point: comfortable line length, the sides easy to tell apart, and long
  points easy to get past. Every page is checked at 320, 375, 768, 1024, 1280 and 1920 px wide, in light and
  dark, and at 100% and 150% text.
- The demo account can read public debates and nothing else.
- The look of the Debates pages and the Inbox is Jacob's to approve from mockups before they're built.

## How it's built

- **Tables** for debates, members, join requests and invites, drafts and their versions, points, comments,
  removal votes, probation and inbox items. The builder chooses names and columns.
- **The clock:** each debate stores its current turn and deadline. One database function moves a debate on
  (start, expire, close). Every write calls it first with the debate locked, so a late or double send is
  always refused. A `pg_cron` job calls it each minute for overdue debates, so nothing waits for a visit.
- **Emails:** the same job asks a Supabase Edge Function, through `pg_net`, to send due reminders. It runs
  inside Supabase, so the secret key stays off Vercel. It uses the Gmail account already planned for sign-up
  emails, whose 500-a-day limit is shared. The builder must check which SMTP port Edge Functions allow.
- **Similar debates:** `pg_trgm` on the statement.
- **Word counts** use the same rule in the browser and the database, plus a character limit as a backstop.
- **Pages to update:** the privacy page (debate visibility, the report exception for hidden debates, reminder emails) and the terms (debate rules, probation).

## Keeping it hidden until it's ready

Database functions can be called directly as soon as they're on the live project, so hiding the tab isn't
enough. A switch in the database, off by default, makes every debate and Inbox function refuse and every
view return nothing. The tab follows the same switch. It's on for local development and tests. Only Jacob
turns it on, after all three parts are live and checked.

While it's off, a short list of test accounts can still use debates, so the timer and emails can be proven on
the live project before anyone else sees them **(call)**. Jacob chooses the accounts. Nobody else can see
debates the testers make.

First, on its own: posts staying up as "Former user". It isn't hidden, because it has nothing to do with the
switch. Then the parts of debates, each its own PR:

1. **Debates and the Inbox:** creating, joining, drafts, rounds, the clock, closing, comments.
2. **Trolls:** votes, review, probation, reports, restart and rollback, privacy and terms.
3. **Reminder emails:** needs the Gmail app password saved in Supabase by Jacob first.

## Testing

- pgTAP for every rule above, including: who can read hidden debates and drafts, sending out of turn or
  late, both closing statements staying hidden until the second, vote counts for teams of 2, 3 and 4,
  probation, rollback with comments, bans and mutes, and the switch with and without a test account. Time is tested by moving stored deadlines, not by waiting.
- Unit tests for word counts, the turn order and the time-left text.
- Browser tests for a full two-person debate, a missed turn, a debate nobody joined, and the Inbox, on phone
  and desktop.

## Left to the builder

Table and function names, indexes, how many debates a page loads, empty and error wording, and how often an
open page checks for changes.
