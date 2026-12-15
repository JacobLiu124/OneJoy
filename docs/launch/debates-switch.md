# Testing debates, then turning them on

Debates are built but off. While they're off, nobody sees the Debates tab, the Inbox or any debate, except
the accounts you add to the test list.

Both steps below are done in the Supabase dashboard for the live project: **SQL Editor**, paste, **Run**.

## Let an account test debates

Use your own account or one you've made for testing. Swap in its username, without the @:

```sql
insert into public.debate_testers (user_id)
select id from public.profiles where username = 'the_username'
on conflict do nothing;
```

It should say one row was added. The account sees the Debates tab the next time it loads a page. You need at
least two test accounts to play a debate, one on each side.

Debates made by testers while the switch is off stay hidden from everyone else, even after you turn it on.

**At least one tester has to be a site admin**, to try reports and the Moderation page. While debates are off,
a site admin who isn't on the list sees none of it.

To take an account off the list:

```sql
delete from public.debate_testers
where user_id = (select id from public.profiles where username = 'the_username');
```

## Set up reminder emails

When a team has 3 hours left and hasn't sent its point, everyone on it gets an email. Nothing is sent until you
finish step 4. Do this **after part 3 is merged**, because merging is what puts the sender on the live project.

1. If you haven't already, do steps 1 and 2 of [the dashboard steps](dashboard-steps.md): the OneJoy Gmail
   account, and Supabase sending sign-up emails through it.
2. Make a **second** app password at <https://myaccount.google.com/apppasswords>, named `OneJoy reminders`. Having
   two means you can cancel one without breaking the other. Don't put it in the code, in chat or in Vercel.
3. Supabase dashboard → **Edge Functions**. `debate-reminders` should be in the list. Open **Secrets** and add:

   | Key                  | Value                        |
   | -------------------- | ---------------------------- |
   | `GMAIL_USER`         | `onejoybible@gmail.com`      |
   | `GMAIL_APP_PASSWORD` | the app password from step 2 |

4. **SQL Editor**, paste, **Run**. This is what starts the emails:

   ```sql
   select vault.create_secret('https://kirtbkotyjqbkjwdxylw.supabase.co', 'project_url');
   ```

### Check it works

You need two test accounts with real email addresses (see "Let an account test debates" above).

1. Start a debate with one account and join the other side with the other.
2. Skip the wait until it starts. Swap in the debate's statement:

   ```sql
   update public.debates set starts_at = now()
   where statement = 'the statement' and phase = 'upcoming';
   ```

3. Wait a minute, check that the debate is running, then move it to 3 hours from the end:

   ```sql
   update public.debates set deadline = now() + interval '2 hours 59 minutes'
   where statement = 'the statement' and phase = 'running';
   ```

4. The affirmative side gets an email within two minutes. Check it isn't in spam. If it is, mark it "Not spam".

If nothing arrives after five minutes, this says why:

```sql
select status, attempts, error, created_at from public.debate_reminders order by created_at desc limit 10;
```

- **No rows:** that account isn't on the test list, has emails turned off, or it's the other side's turn.
- **An error about a username or password:** check the two secrets above. Each email is tried three times,
  the last an hour later. To try again sooner, run the SQL that moves the deadline again: that makes a new reminder.
- **`waiting` with no error:** look at **Edge Functions** → `debate-reminders` → **Logs**.

Once debates are on, the Moderation page tells site admins if emails stop going out.

### Stop the emails

```sql
delete from vault.secrets where name = 'project_url';
```

To start them again, run step 4 again. At most 300 go out in any 24 hours, so sign-up and password emails always
have room in Gmail's 500 a day.

## Site admins

Site admins look at reports, give probation or a ban, and can restart, close or take down any debate,
including ones they're in. To make someone one:

```sql
update public.profiles set is_site_admin = true where username = 'the_username';
```

**Have at least two.** Nobody can deal with a report about themselves, so a report about you waits until
another site admin looks at it. You'll see that one is waiting, but not who sent it.

## Turn debates on for everyone

**Wait until all three parts are live:**

1. Debates and the Inbox.
2. Troll protection, with the privacy and terms pages updated to match (this part).
3. Reminder emails, so nobody loses a debate because they weren't looking. Set up and checked, as above.

Then run:

```sql
update public.app_switches set is_on = true where name = 'debates';

-- Tells everyone the terms changed. Run this one only the first time.
insert into public.notices (user_id, kind, message)
select id, 'info', 'Debates are here. The terms and the privacy note now cover them.' from public.profiles;
```

To turn them off again, run only the first line, with `false`. Nothing is deleted. Debates that are already running
carry on in the background, though, and their turns will run out while people can't see them.
