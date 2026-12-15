-- Debates: a team voting one of its own out. Only the captain can start it, and only about a teammate.

create table public.debate_votes (
  id uuid primary key default gen_random_uuid(),
  debate_id uuid not null references public.debates (id) on delete cascade,
  side text not null check (side in ('affirmative', 'negative')),
  target_id uuid not null references public.profiles (id) on delete cascade,
  started_by uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 300),
  turn_no int, -- when it started; empty before the debate does
  -- 'ended': it no longer made sense, or the captain took it back.
  status text not null default 'open' check (status in ('open', 'passed', 'failed', 'ended')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index debate_one_vote on public.debate_votes (debate_id, side) where status = 'open';
create index debate_votes_target on public.debate_votes (target_id);
create index debate_votes_starter on public.debate_votes (started_by);

create table public.debate_ballots (
  vote_id uuid not null references public.debate_votes (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  agrees boolean not null,
  primary key (vote_id, user_id)
);
create index debate_ballots_user on public.debate_ballots (user_id);

alter table public.debate_votes enable row level security;
alter table public.debate_ballots enable row level security;
revoke all on public.debate_votes, public.debate_ballots from anon, authenticated;

-- Counts an open vote and acts on it. Only people still on the team count. The caller holds the debate's lock.
create function public.settle_vote(vote_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  v public.debate_votes;
  voters int;
  yes int;
  no int;
  verdict text;
begin
  select * into v from public.debate_votes x where x.id = settle_vote.vote_id for update;
  if not found then return null; end if;
  if v.status <> 'open' then return v.status; end if;

  if not exists (select 1 from public.debates d where d.id = v.debate_id and d.phase in ('upcoming', 'running', 'closing'))
     or public.my_side_in(v.debate_id, v.target_id) is distinct from v.side
     or public.debate_captain(v.debate_id, v.side) is distinct from v.started_by then
    verdict := 'ended';
  else
    select count(*), count(*) filter (where b.agrees), count(*) filter (where not b.agrees) into voters, yes, no
    from public.debate_members m
    left join public.debate_ballots b on b.vote_id = v.id and b.user_id = m.user_id
    where m.debate_id = v.debate_id and m.side = v.side and m.left_at is null and m.user_id <> v.target_id;
    verdict := case when yes * 2 > voters then 'passed' when no * 2 >= voters then 'failed' end;
  end if;
  if verdict is null then return 'open'; end if;

  update public.debate_votes set status = verdict, decided_at = now() where id = v.id;
  if verdict = 'passed' then
    perform public.drop_member(v.debate_id, v.target_id, 'removed');
    perform public.inbox_notify(v.target_id, 'removed', v.debate_id, jsonb_build_object('reason', v.reason));
  end if;
  return verdict;
end $$;

-- Anyone leaving, or a new captain, can change or end a vote.
create function public.members_changed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.settle_vote(v.id) from public.debate_votes v
  where v.debate_id = old.debate_id and v.side = old.side and v.status = 'open';
  return null;
end $$;
create trigger members_changed after delete or update of left_at, role on public.debate_members
  for each row execute function public.members_changed();

create function public.start_removal_vote(debate_id uuid, target uuid, reason text) returns text
language plpgsql security definer set search_path = public as $$
#variable_conflict use_variable
declare
  uid uuid := public.assert_can_take_part();
  d public.debates := public.lock_debate(debate_id, uid);
  s text := public.my_side_in(d.id, uid);
  vid uuid;
begin
  if d.phase not in ('upcoming', 'running', 'closing') then raise exception 'debate_over'; end if;
  if public.debate_captain(d.id, s) is distinct from uid or target is null or target = uid
     or public.my_side_in(d.id, target) is distinct from s then
    raise exception 'forbidden';
  end if;
  reason := trim(coalesce(reason, ''));
  if reason = '' then raise exception 'reason_required'; end if;
  if char_length(reason) > 300 then raise exception 'reason_too_long'; end if;
  if exists (select 1 from public.debate_votes v where v.debate_id = d.id and v.side = s and v.status = 'open') then
    raise exception 'vote_open';
  end if;
  if exists (select 1 from public.debate_votes v where v.debate_id = d.id and v.target_id = target
             and v.status = 'failed' and v.turn_no is not distinct from d.turn_no) then
    raise exception 'vote_failed';
  end if;
  insert into public.debate_votes (debate_id, side, target_id, started_by, reason, turn_no)
  values (d.id, s, target, uid, reason, d.turn_no) returning id into vid;
  insert into public.debate_ballots (vote_id, user_id, agrees) values (vid, uid, true);
  return public.settle_vote(vid);
end $$;

create function public.cast_ballot(vote_id uuid, agrees boolean) returns text
language plpgsql security definer set search_path = public as $$
#variable_conflict use_variable
declare
  uid uuid := public.assert_can_take_part();
  d public.debates := public.lock_debate((select x.debate_id from public.debate_votes x where x.id = vote_id), uid);
  v public.debate_votes;
begin
  select * into v from public.debate_votes x where x.id = vote_id;
  if public.my_side_in(d.id, uid) is distinct from v.side or uid = v.target_id or agrees is null then
    raise exception 'forbidden';
  end if;
  if v.status <> 'open' or d.phase not in ('upcoming', 'running', 'closing') then raise exception 'vote_over'; end if;
  insert into public.debate_ballots as b (vote_id, user_id, agrees) values (vote_id, uid, agrees)
  on conflict on constraint debate_ballots_pkey do nothing;
  if not found then raise exception 'already_voted'; end if;
  return public.settle_vote(vote_id);
end $$;

create function public.end_removal_vote(vote_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_take_part();
  d public.debates := public.lock_debate(
    (select x.debate_id from public.debate_votes x where x.id = end_removal_vote.vote_id), uid);
begin
  update public.debate_votes x set status = 'ended', decided_at = now()
  where x.id = end_removal_vote.vote_id and x.started_by = uid and x.status = 'open';
  if not found then raise exception 'vote_over'; end if;
end $$;

-- For the person's teammates only. They find out if it passes.
create view public.debate_open_votes as
select v.id, v.debate_id, v.side, v.target_id, t.display_name as target_name, s.display_name as started_name, v.reason,
       v.started_by = auth.uid() as i_started, mine.agrees as my_ballot, seats.voters, seats.yes_count
from public.debate_votes v
join public.debates d on d.id = v.debate_id and d.phase in ('upcoming', 'running', 'closing')
join public.debate_members me
  on me.debate_id = v.debate_id and me.side = v.side and me.user_id = auth.uid() and me.left_at is null
join public.profiles t on t.id = v.target_id
join public.profiles s on s.id = v.started_by
left join public.debate_ballots mine on mine.vote_id = v.id and mine.user_id = auth.uid()
cross join lateral (
  select count(*)::int as voters, count(*) filter (where b.agrees)::int as yes_count
  from public.debate_members m
  left join public.debate_ballots b on b.vote_id = v.id and b.user_id = m.user_id
  where m.debate_id = v.debate_id and m.side = v.side and m.left_at is null and m.user_id <> v.target_id
) seats
where v.status = 'open' and v.target_id <> auth.uid() and public.i_can_read_debate(v.debate_id);
revoke all on public.debate_open_votes from anon, authenticated;
grant select on public.debate_open_votes to authenticated;

revoke execute on function
  public.settle_vote(uuid), public.members_changed(), public.start_removal_vote(uuid, uuid, text),
  public.cast_ballot(uuid, boolean), public.end_removal_vote(uuid)
from public, anon, authenticated;
grant execute on function
  public.start_removal_vote(uuid, uuid, text), public.cast_ballot(uuid, boolean), public.end_removal_vote(uuid)
to authenticated;
