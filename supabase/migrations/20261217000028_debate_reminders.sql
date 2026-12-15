-- Debates, part 3: one email to each person on a team with 3 hours left that hasn't sent its point.
--
-- The database decides who is due and keeps the list. A Supabase Edge Function takes from it, sends, and reports
-- back. It can only take what is due, so it doesn't matter who calls it.

create table public.debate_reminders (
  id uuid primary key default gen_random_uuid(),
  debate_id uuid not null references public.debates (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  side text not null check (side in ('affirmative', 'negative')),
  turn_no int not null,
  -- The turn's deadline, which tells a restarted turn 1 from the first one.
  deadline timestamptz not null,
  -- skipped: no longer needed, because the point was sent or they left. failed: should have gone out and didn't.
  status text not null default 'waiting' check (status in ('waiting', 'sent', 'skipped', 'failed')),
  attempts int not null default 0,
  claimed_at timestamptz,
  sent_at timestamptz,
  error text,
  created_at timestamptz not null default now(),
  unique (debate_id, user_id, deadline)
);
create index debate_reminders_user on public.debate_reminders (user_id);
create index debate_reminders_waiting on public.debate_reminders (deadline) where status = 'waiting';
create index debate_reminders_sent on public.debate_reminders (sent_at) where status = 'sent';

-- Kept apart from profiles, which other people can read.
create table public.debate_email_opt_outs (
  user_id uuid primary key references public.profiles (id) on delete cascade
);

alter table public.debate_reminders enable row level security;
alter table public.debate_email_opt_outs enable row level security;
revoke all on public.debate_reminders, public.debate_email_opt_outs from anon, authenticated;

-- ---------- who is due ----------
-- Everyone who should have a reminder right now. The turn rule is the one my_tasks uses for 'your_turn'.
create view public.debate_reminders_due as
select d.id as debate_id, m.user_id, m.side, d.turn_no, d.deadline
from public.debates d
join public.debate_members m on m.debate_id = d.id and m.left_at is null
join auth.users u on u.id = m.user_id
where d.deadline > now() and d.deadline <= now() + interval '3 hours'
  and ((d.phase = 'running' and m.side = public.turn_side(d.turn_no))
       or (d.phase = 'closing' and not exists (
             select 1 from public.debate_points p
             where p.debate_id = d.id and p.side = m.side and p.turn_no = 7 and p.removed_at is null)))
  and u.email is not null and u.email_confirmed_at is not null
  and public.debates_on(m.user_id) and not public.is_demo(m.user_id)
  -- Muted people can finish debates they're in. Banned people can't.
  and public.global_restriction(m.user_id) is distinct from 'banned'
  and not exists (select 1 from public.debate_email_opt_outs o where o.user_id = m.user_id);
revoke all on public.debate_reminders_due from anon, authenticated;

-- Brings the list up to date: adds who is due, and closes the ones that aren't any more.
create function public.queue_debate_reminders() returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.debate_reminders (debate_id, user_id, side, turn_no, deadline)
  select debate_id, user_id, side, turn_no, deadline from public.debate_reminders_due
  on conflict (debate_id, user_id, deadline) do nothing;

  update public.debate_reminders r
  set status = case when r.deadline <= now() then 'failed' else 'skipped' end
  where r.status = 'waiting'
    -- One taken in the last 5 minutes may be on its way.
    and (r.claimed_at is null or r.claimed_at < now() - interval '5 minutes')
    and not exists (select 1 from public.debate_reminders_due x
                    where x.debate_id = r.debate_id and x.user_id = r.user_id and x.deadline = r.deadline);
end $$;

-- Gmail allows 500 emails a day. The rest are for sign-ups and password resets.
create function public.debate_reminder_room() returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, 300 - count(*))::int from public.debate_reminders
  where status = 'sent' and sent_at > now() - interval '24 hours'
$$;

-- Three tries. The last waits an hour, so there's time to fix a broken Gmail password.
create function public.can_try_reminder(attempts int, claimed_at timestamptz) returns boolean
language sql stable set search_path = public as $$
  select attempts < 3 and (claimed_at is null
    or claimed_at < now() - case when attempts < 2 then interval '5 minutes' else interval '1 hour' end)
$$;

-- ---------- for the sender ----------
create function public.claim_debate_reminders() returns table (
  id uuid, email text, display_name text, timezone text, debate_id uuid, statement text, is_hidden boolean,
  side text, is_closing boolean, deadline timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  -- Anyone can call the sender's address, so the off switch has to work here too.
  if not exists (select 1 from vault.secrets s where s.name = 'project_url') then return; end if;
  perform public.queue_debate_reminders();
  return query
  with took as (
    update public.debate_reminders r set claimed_at = now(), attempts = r.attempts + 1
    where r.id in (
      select w.id from public.debate_reminders w
      join public.debate_reminders_due x
        on x.debate_id = w.debate_id and x.user_id = w.user_id and x.deadline = w.deadline
      where w.status = 'waiting' and public.can_try_reminder(w.attempts, w.claimed_at)
      order by w.deadline, w.created_at, w.id
      limit least(10, public.debate_reminder_room())
      for update of w skip locked)
    returning r.*)
  select t.id, u.email::text, p.display_name, p.timezone, t.debate_id, d.statement, d.is_hidden, t.side,
         d.phase = 'closing', t.deadline
  from took t
  join auth.users u on u.id = t.user_id
  join public.profiles p on p.id = t.user_id
  join public.debates d on d.id = t.debate_id
  order by t.deadline;
end $$;

create function public.finish_debate_reminder(id uuid, error text default null) returns void
language sql security definer set search_path = public as $$
  update public.debate_reminders r
  set status = case when finish_debate_reminder.error is null then 'sent' when r.attempts >= 3 then 'failed' else 'waiting' end,
      sent_at = case when finish_debate_reminder.error is null then now() end,
      error = left(regexp_replace(finish_debate_reminder.error, '[^\s<>]+@[^\s<>]+', '[address]', 'g'), 200)
  where r.id = finish_debate_reminder.id and r.status <> 'sent'
$$;

-- ---------- the timer ----------
create extension if not exists pg_net with schema extensions;

-- Its own job, so a fault in sending email can never stop a debate moving on. Does nothing until the project's
-- address is in Vault, which is the last step in docs/launch/debates-switch.md.
create function public.debate_reminders_tick() returns void
language plpgsql security definer set search_path = public as $$
declare project text := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url');
begin
  if project is null then return; end if;
  perform public.queue_debate_reminders();
  if public.debate_reminder_room() > 0 and exists (
    select 1 from public.debate_reminders
    where status = 'waiting' and public.can_try_reminder(attempts, claimed_at)
  ) then
    perform net.http_post(url := rtrim(project, '/') || '/functions/v1/debate-reminders', timeout_milliseconds := 150000);
  end if;
end $$;

select cron.schedule('debate-reminders', '* * * * *', 'select public.debate_reminders_tick()');

-- ---------- the setting ----------
create function public.my_debate_emails() returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.debate_email_opt_outs where user_id = auth.uid())
$$;

create function public.set_debate_emails(wanted boolean) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_can_write();
begin
  if wanted then
    delete from public.debate_email_opt_outs where user_id = uid;
  else
    insert into public.debate_email_opt_outs (user_id) values (uid) on conflict do nothing;
  end if;
end $$;

-- ---------- when emails stop ----------
-- If the Gmail password is cancelled, nobody would notice until teams started losing debates.
create function public.reminder_health() returns table (is_set_up boolean, unsent int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.am_site_admin() then raise exception 'forbidden'; end if;
  return query select
    exists (select 1 from vault.secrets where name = 'project_url'),
    (select count(*)::int from public.debate_reminders
     where created_at > now() - interval '24 hours'
       and (status = 'failed' or (status = 'waiting' and created_at < now() - interval '20 minutes')));
end $$;

-- ---------- cleaning up ----------
-- As in 20261215000023, with old reminders.
create or replace function public.debates_cleanup() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from cron.job_run_details where end_time < now() - interval '7 days';
  delete from public.debate_drafts f using public.debates d where d.id = f.debate_id and d.phase in ('closed', 'cancelled');
  delete from public.debate_draft_versions v using public.debates d
  where d.id = v.debate_id and d.phase in ('closed', 'cancelled');
  delete from public.inbox_items where read_at < now() - interval '30 days';
  delete from public.debate_reminders where created_at < now() - interval '30 days';
end $$;

revoke execute on function
  public.queue_debate_reminders(), public.debate_reminder_room(), public.can_try_reminder(int, timestamptz), public.claim_debate_reminders(),
  public.finish_debate_reminder(uuid, text), public.debate_reminders_tick(),
  public.my_debate_emails(), public.set_debate_emails(boolean), public.reminder_health()
from public, anon, authenticated;
grant execute on function
  public.claim_debate_reminders(), public.finish_debate_reminder(uuid, text), public.debate_reminders_tick()
to service_role;
grant execute on function public.my_debate_emails(), public.set_debate_emails(boolean), public.reminder_health() to authenticated;
