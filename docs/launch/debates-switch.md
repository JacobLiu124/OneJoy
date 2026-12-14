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
3. Reminder emails, so nobody loses a debate because they weren't looking.

Then run:

```sql
update public.app_switches set is_on = true where name = 'debates';

-- Tells everyone the terms changed. Run this one only the first time.
insert into public.notices (user_id, kind, message)
select id, 'info', 'Debates are here. The terms and the privacy note now cover them.' from public.profiles;
```

To turn them off again, run only the first line, with `false`. Nothing is deleted. Debates that are already running
carry on in the background, though, and their turns will run out while people can't see them.
