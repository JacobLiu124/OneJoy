-- Debates, part 1: the off switch, the tables, who can read a debate, and starting one.
-- Everything goes through functions and read-only views (ADR 0002); no client touches a table.

create extension if not exists pg_trgm with schema extensions;

-- ---------- the switch ----------
-- Functions can be called directly as soon as they're live, so hiding the tab isn't enough: while a switch
-- is off, only the people in debate_testers can use debates.
create table public.app_switches (
  name text primary key,
  is_on boolean not null default false
);
insert into public.app_switches (name) values ('debates');
create table public.debate_testers (
  user_id uuid primary key references public.profiles (id) on delete cascade
);

-- ---------- tables ----------
create table public.debates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete set null,
  statement text not null check (char_length(statement) between 1 and 150),
  background text check (char_length(background) <= 1500),
  owner_side text not null check (owner_side in ('affirmative', 'negative')),
  team_size int not null check (team_size between 1 and 4),
  starts_at timestamptz not null,
  turn_hours int not null check (turn_hours in (12, 24)),
  is_private boolean not null default false,
  is_hidden boolean not null default false check (is_private or not is_hidden),
  phase text not null default 'upcoming'
    check (phase in ('upcoming', 'running', 'closing', 'closed', 'cancelled')),
  -- 1 to 6: odd is the affirmative's, even the negative's. 7: closing statements, both sides at once.
  turn_no int check (turn_no between 1 and 7),
  deadline timestamptz,
  outcome text check (outcome in ('no_opponent', 'affirmative_won', 'negative_won', 'completed', 'no_winner')),
  declined_count int not null default 0,
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index debates_owner on public.debates (owner_id);
create index debates_by_phase on public.debates (phase, starts_at);
create index debates_due on public.debates (deadline) where phase in ('running', 'closing');

create table public.debate_members (
  debate_id uuid not null references public.debates (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  side text not null check (side in ('affirmative', 'negative')),
  role text not null default 'member' check (role in ('captain', 'member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (debate_id, user_id)
);
create index debate_members_user on public.debate_members (user_id);
create unique index debate_one_captain on public.debate_members (debate_id, side)
  where role = 'captain' and left_at is null;

create table public.debate_requests (
  id uuid primary key default gen_random_uuid(),
  debate_id uuid not null references public.debates (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  side text not null check (side in ('affirmative', 'negative')),
  -- 'join' is someone asking to come in; 'call_out' (public) and 'invite' (private) ask them.
  kind text not null check (kind in ('join', 'call_out', 'invite')),
  as_captain boolean not null default false,
  reason text check (char_length(reason) <= 300),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'withdrawn')),
  created_at timestamptz not null default now()
);
create unique index debate_one_pending on public.debate_requests (debate_id, user_id) where status = 'pending';
create index debate_requests_user on public.debate_requests (user_id);

-- Things that happened, for the Inbox. What needs doing is worked out from the debates themselves (my_tasks).
create table public.inbox_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  debate_id uuid references public.debates (id) on delete cascade,
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index inbox_items_user on public.inbox_items (user_id, created_at desc);
create index inbox_items_debate on public.inbox_items (debate_id);

alter table public.app_switches enable row level security;
alter table public.debate_testers enable row level security;
alter table public.debates enable row level security;
alter table public.debate_members enable row level security;
alter table public.debate_requests enable row level security;
alter table public.inbox_items enable row level security;
revoke all on public.app_switches, public.debate_testers, public.debates, public.debate_members,
  public.debate_requests, public.inbox_items from anon, authenticated;

-- ---------- helpers (internal unless granted below) ----------
create function public.is_debate_tester(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.debate_testers where user_id = uid)
$$;

create function public.debates_on(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select uid is not null and (
    coalesce((select is_on from public.app_switches where name = 'debates'), false)
    or public.is_debate_tester(uid))
$$;

create function public.i_can_use_debates() returns boolean
language sql stable security definer set search_path = public as $$
  select public.debates_on(auth.uid())
$$;

create function public.assert_can_debate() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public.assert_can_write();
begin
  if not public.debates_on(uid) then raise exception 'debates_off'; end if;
  if public.global_restriction(uid) is not null then
    raise exception '%', public.global_restriction(uid);
  end if;
  return uid;
end $$;

-- A hidden debate is for the people in it: anyone who is or was on a team, or has been asked to join.
create function public.can_read_debate(did uuid, uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.debates d
    where d.id = did and d.phase <> 'cancelled' and public.debates_on(uid)
      and (not d.is_test or public.is_debate_tester(uid))
      and (not d.is_hidden
           or exists (select 1 from public.debate_members m where m.debate_id = d.id and m.user_id = uid)
           or exists (select 1 from public.debate_requests r where r.debate_id = d.id and r.user_id = uid
                      and r.status in ('pending', 'accepted'))))
$$;

create function public.i_can_read_debate(did uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_read_debate(did, auth.uid())
$$;

-- The same rule as src/lib/words.ts: whatever is between white space.
create function public.word_count(t text) returns int
language sql immutable set search_path = public as $$
  select count(*)::int from regexp_split_to_table(coalesce(t, ''), E'[\\s\u00a0\u2007\u202f\ufeff]+') w where w <> ''
$$;

create function public.assert_words(t text, max_words int, max_chars int) returns void
language plpgsql immutable set search_path = public as $$
begin
  if public.word_count(t) > max_words then raise exception 'too_many_words'; end if;
  if char_length(t) > max_chars then raise exception 'too_many_characters'; end if;
end $$;

-- Locks the debate, so two people acting at once take turns.
create function public.lock_debate(did uuid, uid uuid) returns public.debates
language plpgsql security definer set search_path = public as $$
declare d public.debates;
begin
  select * into d from public.debates where id = did for update;
  if d.id is null or not public.can_read_debate(did, uid) then raise exception 'debate_not_found'; end if;
  return d;
end $$;

-- Three unfinished debates each. Locks the person, so two joins at once can't both take the last place.
create function public.assert_has_room(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  if (select count(*) from public.debate_members m join public.debates d on d.id = m.debate_id
      where m.user_id = uid and m.left_at is null and d.phase in ('upcoming', 'running', 'closing')) >= 3 then
    raise exception 'too_many_debates';
  end if;
end $$;

create function public.inbox_notify(uid uuid, kind text, did uuid, data jsonb default '{}') returns void
language sql security definer set search_path = public as $$
  insert into public.inbox_items (user_id, kind, debate_id, data) values (uid, kind, did, data)
$$;

-- ---------- starting and cancelling ----------
create function public.create_debate(
  statement text, background text, owner_side text, team_size int, starts_at timestamptz,
  turn_hours int, is_private boolean, is_hidden boolean)
returns uuid
language plpgsql security definer set search_path = public as $$
#variable_conflict use_variable
declare
  uid uuid := public.assert_can_debate();
  did uuid;
begin
  statement := trim(regexp_replace(coalesce(statement, ''), '\s+', ' ', 'g'));
  background := nullif(trim(background), '');
  if statement = '' then raise exception 'statement_required'; end if;
  if char_length(statement) > 150 then raise exception 'statement_too_long'; end if;
  perform public.assert_words(background, 150, 1500);
  if owner_side is null or owner_side not in ('affirmative', 'negative') then raise exception 'invalid_side'; end if;
  if team_size is null or team_size not between 1 and 4 then raise exception 'invalid_team_size'; end if;
  if turn_hours is null or turn_hours not in (12, 24) then raise exception 'invalid_turn'; end if;
  -- Ten minutes' grace, so a form that was filled in slowly isn't refused.
  if starts_at is null or starts_at < now() + interval '23 hours 50 minutes'
     or starts_at > now() + interval '7 days' then
    raise exception 'invalid_start';
  end if;
  if coalesce(is_hidden, false) and not coalesce(is_private, false) then
    raise exception 'hidden_needs_private';
  end if;
  perform public.assert_has_room(uid);

  insert into public.debates (owner_id, statement, background, owner_side, team_size, starts_at, turn_hours,
                              is_private, is_hidden, is_test)
  values (uid, statement, background, owner_side, team_size, starts_at, turn_hours,
          coalesce(is_private, false), coalesce(is_hidden, false),
          -- Made while the switch is off: only ever for testers.
          not (select s.is_on from public.app_switches s where s.name = 'debates'))
  returning id into did;
  insert into public.debate_members (debate_id, user_id, side, role) values (did, uid, owner_side, 'captain');
  return did;
end $$;

-- Internal: ends an upcoming debate for everyone and tells the people it concerns.
create function public.cancel_upcoming(did uuid, actor uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.inbox_notify(u.user_id, 'debate_cancelled', did) from (
    select m.user_id from public.debate_members m where m.debate_id = did and m.left_at is null
    union
    select r.user_id from public.debate_requests r where r.debate_id = did and r.status = 'pending'
  ) u where u.user_id is distinct from actor;
  update public.debate_requests set status = 'withdrawn' where debate_id = did and status = 'pending';
  update public.debates set phase = 'cancelled', closed_at = now() where id = did;
end $$;

create function public.cancel_debate(id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_write();
  d public.debates := public.lock_debate(cancel_debate.id, uid);
begin
  if d.owner_id is distinct from uid then raise exception 'forbidden'; end if;
  if d.phase <> 'upcoming' or d.starts_at <= now() then raise exception 'debate_started'; end if;
  perform public.cancel_upcoming(d.id, uid);
end $$;

-- Up to five, closest first. Hidden debates are never suggested, not even to the people in them.
create function public.similar_debates(q text) returns table (id uuid, statement text, phase text)
language sql stable security definer set search_path = public, extensions as $$
  select d.id, d.statement, d.phase from public.debates d
  where not d.is_hidden and similarity(d.statement, left(q, 150)) > 0.2
    and public.can_read_debate(d.id, auth.uid())
  order by similarity(d.statement, left(q, 150)) desc, d.created_at desc
  limit 5
$$;

-- ---------- views ----------
create view public.debate_list as
select
  d.id, d.statement, d.background, d.owner_id, o.display_name as owner_name, o.username as owner_username,
  d.owner_side, d.team_size, d.starts_at, d.turn_hours, d.is_private, d.is_hidden, d.phase, d.turn_no,
  d.deadline, d.outcome, d.declined_count, d.created_at, d.closed_at,
  seats.affirmative_count, seats.negative_count,
  case when me.left_at is null then me.side end as my_side,
  case when me.left_at is null then me.role end as my_role,
  (me.left_at is not null) as i_left
from public.debates d
left join public.profiles o on o.id = d.owner_id
left join public.debate_members me on me.debate_id = d.id and me.user_id = auth.uid()
cross join lateral (
  select count(*) filter (where m.side = 'affirmative')::int as affirmative_count,
         count(*) filter (where m.side = 'negative')::int as negative_count
  from public.debate_members m where m.debate_id = d.id and m.left_at is null
) seats
where public.i_can_read_debate(d.id);

create view public.debate_people as
select m.debate_id, m.user_id, p.username, p.display_name, m.side, m.role, m.joined_at
from public.debate_members m
join public.profiles p on p.id = m.user_id
where m.left_at is null and public.i_can_read_debate(m.debate_id);

revoke all on public.debate_list, public.debate_people from anon, authenticated;
grant select on public.debate_list, public.debate_people to authenticated;

-- ---------- who may call what ----------
revoke execute on function
  public.is_debate_tester(uuid), public.debates_on(uuid), public.i_can_use_debates(), public.assert_can_debate(),
  public.can_read_debate(uuid, uuid), public.i_can_read_debate(uuid), public.word_count(text),
  public.assert_words(text, int, int), public.lock_debate(uuid, uuid), public.assert_has_room(uuid),
  public.inbox_notify(uuid, text, uuid, jsonb), public.cancel_upcoming(uuid, uuid),
  public.create_debate(text, text, text, int, timestamptz, int, boolean, boolean),
  public.cancel_debate(uuid), public.similar_debates(text)
from public, anon, authenticated;
grant execute on function
  public.i_can_use_debates(), public.i_can_read_debate(uuid), public.word_count(text),
  public.create_debate(text, text, text, int, timestamptz, int, boolean, boolean),
  public.cancel_debate(uuid), public.similar_debates(text)
to authenticated;
