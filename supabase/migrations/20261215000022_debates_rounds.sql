-- Debates: the clock, the shared draft, points and closing statements.
--
-- Each debate stores its turn and deadline. Writes check the deadline themselves, so a late send is refused
-- even if the timer is behind. Closing an overdue debate is left to the timer: a function that raised an error
-- would undo its own closing.

create extension if not exists pg_cron with schema pg_catalog;

create function public.turn_side(turn_no int) returns text
language sql immutable set search_path = public as $$
  select case when turn_no between 1 and 6 then case when turn_no % 2 = 1 then 'affirmative' else 'negative' end end
$$;
create function public.turn_round(turn_no int) returns int
language sql immutable set search_path = public as $$
  select case when turn_no between 1 and 6 then (turn_no + 1) / 2 end
$$;

-- ---------- tables ----------
create table public.debate_drafts (
  debate_id uuid not null references public.debates (id) on delete cascade,
  side text not null check (side in ('affirmative', 'negative')),
  turn_no int not null check (turn_no between 1 and 7),
  body text not null default '',
  version int not null default 0,
  ready_by uuid references public.profiles (id) on delete set null,
  locked_by uuid references public.profiles (id) on delete set null,
  locked_until timestamptz,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (debate_id, side, turn_no)
);

create table public.debate_draft_versions (
  id uuid primary key default gen_random_uuid(),
  debate_id uuid not null references public.debates (id) on delete cascade,
  side text not null,
  turn_no int not null,
  body text not null,
  saved_by uuid references public.profiles (id) on delete set null,
  saved_at timestamptz not null default now()
);
create index debate_draft_versions_draft on public.debate_draft_versions (debate_id, side, turn_no, saved_at desc);

create table public.debate_points (
  id uuid primary key default gen_random_uuid(),
  debate_id uuid not null references public.debates (id) on delete cascade,
  side text not null check (side in ('affirmative', 'negative')),
  turn_no int not null check (turn_no between 1 and 7),
  body text not null check (char_length(body) between 1 and 5000),
  author_id uuid references public.profiles (id) on delete set null,
  approved_by uuid references public.profiles (id) on delete set null,
  was_approved boolean not null default false, -- approved_by is also empty once that account is gone
  sent_at timestamptz not null default now(),
  removed_at timestamptz
);
create unique index debate_one_point on public.debate_points (debate_id, side, turn_no) where removed_at is null;

alter table public.debate_drafts enable row level security;
alter table public.debate_draft_versions enable row level security;
alter table public.debate_points enable row level security;
revoke all on public.debate_drafts, public.debate_draft_versions, public.debate_points from anon, authenticated;

-- ---------- the clock ----------
create function public.start_turn(did uuid, turn int) returns void
language sql security definer set search_path = public as $$
  -- Counted from now, not from when it was due, so nobody loses time to a late timer.
  update public.debates set turn_no = turn, phase = case when turn = 7 then 'closing' else 'running' end,
    deadline = now() + make_interval(hours => turn_hours)
  where id = did
$$;

create function public.advance_debate(did uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  d public.debates;
  s text;
begin
  select * into d from public.debates where id = did for update;
  if d.phase = 'upcoming' and d.starts_at <= now() then
    if public.debate_seats_taken(did, 'affirmative') = 0 or public.debate_seats_taken(did, 'negative') = 0 then
      perform public.close_debate(did, 'no_opponent');
      return;
    end if;
    update public.debate_requests set status = 'withdrawn' where debate_id = did and status = 'pending';
    foreach s in array array['affirmative', 'negative'] loop
      if public.debate_captain(did, s) is null then perform public.pick_captain(did, s, true); end if;
    end loop;
    perform public.start_turn(did, 1);
    perform public.inbox_notify(m.user_id, 'debate_started', did)
    from public.debate_members m where m.debate_id = did and m.left_at is null;
  elsif d.phase = 'running' and d.deadline <= now() then
    perform public.close_debate(did,
      case when public.turn_side(d.turn_no) = 'affirmative' then 'negative_won' else 'affirmative_won' end);
  elsif d.phase = 'closing' and d.deadline <= now() then
    perform public.close_debate(did, 'completed');
  end if;
end $$;

create function public.debates_tick() returns void
language plpgsql security definer set search_path = public as $$
declare did uuid;
begin
  for did in
    select id from public.debates
    where (phase = 'upcoming' and starts_at <= now()) or (phase in ('running', 'closing') and deadline <= now())
    order by coalesce(deadline, starts_at)
    for update skip locked
  loop
    begin
      perform public.advance_debate(did);
    exception when others then
      raise warning 'debate % could not move on: %', did, sqlerrm;
    end;
  end loop;
end $$;

create function public.debates_cleanup() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from cron.job_run_details where end_time < now() - interval '7 days';
  delete from public.debate_drafts f using public.debates d where d.id = f.debate_id and d.phase in ('closed', 'cancelled');
  delete from public.debate_draft_versions v using public.debates d
  where d.id = v.debate_id and d.phase in ('closed', 'cancelled');
end $$;

select cron.schedule('debates-tick', '* * * * *', 'select public.debates_tick()');
select cron.schedule('debates-cleanup', '17 3 * * *', 'select public.debates_cleanup()');

-- ---------- writing ----------
create function public.my_side_in(did uuid, uid uuid) returns text
language sql stable security definer set search_path = public as $$
  select side from public.debate_members where debate_id = did and user_id = uid and left_at is null
$$;

-- Returns the caller's side if it's that side's turn and there's time left. `turn` is the one their page
-- was showing: every turn's draft starts again from version 0, so the version alone can't tell them apart.
create function public.assert_my_turn(d public.debates, uid uuid, turn int) returns text
language plpgsql stable security definer set search_path = public as $$
declare s text := public.my_side_in(d.id, uid);
begin
  if s is null then raise exception 'forbidden'; end if;
  if d.phase in ('closed', 'cancelled') then raise exception 'turn_over'; end if;
  if d.phase = 'upcoming' or (d.phase = 'running' and public.turn_side(d.turn_no) <> s)
     or (d.phase = 'closing' and exists (select 1 from public.debate_points p where p.debate_id = d.id
         and p.side = s and p.turn_no = 7 and p.removed_at is null)) then
    raise exception 'not_your_turn';
  end if;
  if d.deadline <= now() or turn is distinct from d.turn_no then raise exception 'turn_over'; end if;
  return s;
end $$;

-- `keep_copy` is for bringing an older version back: what it replaces can always be brought back too.
create function public.save_draft(debate_id uuid, turn int, body text, base_version int, keep_copy boolean default false)
returns int
language plpgsql security definer set search_path = public as $$
#variable_conflict use_variable
declare
  uid uuid := public.assert_can_take_part();
  d public.debates := public.lock_debate(debate_id, uid);
  s text := public.assert_my_turn(d, uid, turn);
  f public.debate_drafts;
  last_copy timestamptz;
begin
  body := coalesce(body, '');
  if char_length(body) > 10000 then raise exception 'too_many_characters'; end if;
  insert into public.debate_drafts (debate_id, side, turn_no) values (d.id, s, d.turn_no) on conflict do nothing;
  select * into f from public.debate_drafts x where x.debate_id = d.id and x.side = s and x.turn_no = d.turn_no;

  if f.locked_by <> uid and f.locked_until > now() and public.my_side_in(d.id, f.locked_by) = s then
    raise exception 'draft_locked';
  end if;
  if base_version is distinct from f.version then raise exception 'draft_changed'; end if;

  if body = f.body then
    update public.debate_drafts x set locked_by = uid, locked_until = now() + interval '5 minutes'
    where x.debate_id = d.id and x.side = s and x.turn_no = d.turn_no;
    return f.version;
  end if;

  -- Keep a copy when someone else takes over, every five minutes, and when most of it disappears.
  select max(v.saved_at) into last_copy from public.debate_draft_versions v
  where v.debate_id = d.id and v.side = s and v.turn_no = d.turn_no;
  if trim(f.body) <> '' and (keep_copy or f.updated_by is distinct from uid or last_copy is null
       or last_copy < now() - interval '5 minutes' or char_length(body) * 2 < char_length(f.body)) then
    insert into public.debate_draft_versions (debate_id, side, turn_no, body, saved_by)
    values (d.id, s, d.turn_no, f.body, f.updated_by);
  end if;

  update public.debate_drafts x set body = body, version = f.version + 1, ready_by = null, locked_by = uid,
    locked_until = now() + interval '5 minutes', updated_by = uid, updated_at = now()
  where x.debate_id = d.id and x.side = s and x.turn_no = d.turn_no;
  return f.version + 1;
end $$;

create function public.release_draft(debate_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_can_take_part();
begin
  update public.debate_drafts x set locked_by = null, locked_until = null
  where x.debate_id = release_draft.debate_id and x.locked_by = uid;
end $$;

create function public.assert_sendable(f public.debate_drafts, version int) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if f.debate_id is null or public.word_count(f.body) = 0 then raise exception 'draft_empty'; end if;
  if f.version is distinct from assert_sendable.version then raise exception 'draft_changed'; end if;
  perform public.assert_words(trim(f.body), 500, 5000);
end $$;

create function public.mark_draft_ready(debate_id uuid, turn int, version int) returns void
language plpgsql security definer set search_path = public as $$
#variable_conflict use_variable
declare
  uid uuid := public.assert_can_take_part();
  d public.debates := public.lock_debate(debate_id, uid);
  s text := public.assert_my_turn(d, uid, turn);
  f public.debate_drafts;
begin
  select * into f from public.debate_drafts x where x.debate_id = d.id and x.side = s and x.turn_no = d.turn_no;
  perform public.assert_sendable(f, version);
  -- Two people have to agree: the writer says it's ready, someone else approves. If the writer has gone, anyone can.
  if f.updated_by <> uid and public.my_side_in(d.id, f.updated_by) = s then raise exception 'forbidden'; end if;
  update public.debate_drafts x set ready_by = uid, locked_by = null, locked_until = null
  where x.debate_id = d.id and x.side = s and x.turn_no = d.turn_no;
end $$;

create function public.send_point(debate_id uuid, turn int, version int) returns void
language plpgsql security definer set search_path = public as $$
#variable_conflict use_variable
declare
  uid uuid := public.assert_can_take_part();
  d public.debates := public.lock_debate(debate_id, uid);
  s text := public.assert_my_turn(d, uid, turn);
  f public.debate_drafts;
  approved boolean;
begin
  select * into f from public.debate_drafts x where x.debate_id = d.id and x.side = s and x.turn_no = d.turn_no;
  perform public.assert_sendable(f, version);
  approved := f.ready_by is not null and f.ready_by <> uid and f.updated_by is distinct from uid;
  if not (approved or public.debate_seats_taken(d.id, s) = 1
          or (public.debate_captain(d.id, s) = uid and d.deadline - now() <= interval '3 hours')) then
    raise exception 'needs_approval';
  end if;

  insert into public.debate_points (debate_id, side, turn_no, body, author_id, approved_by, was_approved)
  values (d.id, s, d.turn_no, trim(f.body), f.updated_by, case when approved then uid end, approved);
  delete from public.debate_drafts x where x.debate_id = d.id and x.side = s and x.turn_no = d.turn_no;
  delete from public.debate_draft_versions v where v.debate_id = d.id and v.side = s and v.turn_no = d.turn_no;

  if d.phase = 'running' then
    perform public.start_turn(d.id, d.turn_no + 1);
    perform public.inbox_notify(m.user_id, 'new_point', d.id, jsonb_build_object('side', s, 'turn', d.turn_no))
    from public.debate_members m where m.debate_id = d.id and m.left_at is null and m.user_id <> uid;
  elsif (select count(*) from public.debate_points p
         where p.debate_id = d.id and p.turn_no = 7 and p.removed_at is null) = 2 then
    perform public.close_debate(d.id, 'completed');
  end if;
end $$;

-- ---------- views ----------
create view public.my_draft as
select f.debate_id, f.side, f.turn_no, f.body, f.version, f.ready_by, r.display_name as ready_name,
       l.user_id as locked_by, l.display_name as locked_name,
       case when l.user_id is not null then f.locked_until end as locked_until,
       f.updated_by, u.display_name as updated_name, f.updated_at
from public.debate_drafts f
join public.debates d on d.id = f.debate_id and d.turn_no = f.turn_no and d.phase in ('running', 'closing')
join public.debate_members me on me.debate_id = f.debate_id and me.side = f.side and me.user_id = auth.uid() and me.left_at is null
left join public.profiles r on r.id = f.ready_by
left join public.profiles u on u.id = f.updated_by
left join lateral (
  select m.user_id, p.display_name from public.debate_members m join public.profiles p on p.id = m.user_id
  where m.debate_id = f.debate_id and m.user_id = f.locked_by and m.side = f.side and m.left_at is null
    and f.locked_until > now()
) l on true
where public.i_can_read_debate(f.debate_id);

create view public.my_draft_versions as
select v.id, v.debate_id, v.turn_no, v.body, coalesce(p.display_name, 'Former user') as saved_name, v.saved_at
from public.debate_draft_versions v
join public.debates d on d.id = v.debate_id and d.turn_no = v.turn_no and d.phase in ('running', 'closing')
join public.debate_members me on me.debate_id = v.debate_id and me.side = v.side and me.user_id = auth.uid() and me.left_at is null
left join public.profiles p on p.id = v.saved_by
where public.i_can_read_debate(v.debate_id);

-- Closing statements stay with their own side until the debate closes.
create view public.debate_points_view as
select p.id, p.debate_id, p.side, p.turn_no, public.turn_round(p.turn_no) as round, p.body,
       p.author_id, coalesce(a.display_name, 'Former user') as author_name, a.username as author_username,
       case when p.was_approved then coalesce(b.display_name, 'Former user') end as approved_name, p.sent_at
from public.debate_points p
join public.debates d on d.id = p.debate_id
left join public.profiles a on a.id = p.author_id
left join public.profiles b on b.id = p.approved_by
where p.removed_at is null and public.i_can_read_debate(p.debate_id)
  and (p.turn_no < 7 or d.phase = 'closed'
       or exists (select 1 from public.debate_members m where m.debate_id = p.debate_id and m.side = p.side
                  and m.user_id = auth.uid() and m.left_at is null));

revoke all on public.my_draft, public.my_draft_versions, public.debate_points_view from anon, authenticated;
grant select on public.my_draft, public.my_draft_versions, public.debate_points_view to authenticated;

revoke execute on function
  public.turn_side(int), public.turn_round(int), public.start_turn(uuid, int), public.advance_debate(uuid),
  public.debates_tick(), public.debates_cleanup(), public.my_side_in(uuid, uuid),
  public.assert_my_turn(public.debates, uuid, int), public.save_draft(uuid, int, text, int, boolean), public.release_draft(uuid),
  public.assert_sendable(public.debate_drafts, int), public.mark_draft_ready(uuid, int, int), public.send_point(uuid, int, int)
from public, anon, authenticated;
grant execute on function
  public.turn_round(int), public.save_draft(uuid, int, text, int, boolean), public.release_draft(uuid),
  public.mark_draft_ready(uuid, int, int), public.send_point(uuid, int, int)
to authenticated;
grant execute on function public.debates_tick() to service_role;
