-- Debates, part 2: probation and bans from debates, and the log of what moderators do.

create table public.debate_penalties (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  is_ban boolean not null default false,
  until timestamptz,
  given_at timestamptz not null default now(),
  check (is_ban or until is not null)
);

-- Usernames are copied, so the log outlives an account or a debate.
create table public.debate_actions (
  id uuid primary key default gen_random_uuid(),
  debate_id uuid references public.debates (id) on delete set null,
  action text not null check (action in
    ('restart', 'rollback', 'close', 'take_down', 'delete', 'probation', 'ban', 'lift', 'no_penalty')),
  actor_id uuid references public.profiles (id) on delete set null,
  actor_username text not null,
  target_username text,
  created_at timestamptz not null default now()
);
create index debate_actions_recent on public.debate_actions (created_at desc);
create index debate_actions_debate on public.debate_actions (debate_id);

alter table public.debate_penalties enable row level security;
alter table public.debate_actions enable row level security;
revoke all on public.debate_penalties, public.debate_actions from anon, authenticated;

create function public.log_debate_action(did uuid, act text, actor uuid, target_name text default null) returns uuid
language sql security definer set search_path = public as $$
  insert into public.debate_actions (debate_id, action, actor_id, actor_username, target_username)
  values (did, act, actor, public.username_of(actor), target_name)
  returning id
$$;

-- ---------- what a penalty stops ----------
create function public.debate_penalty(uid uuid) returns text
language sql stable security definer set search_path = public as $$
  select case when is_ban then 'debate_ban' when until > now() then 'debate_probation' end
  from public.debate_penalties where user_id = uid
$$;

create function public.my_debate_penalty() returns table (kind text, until timestamptz)
language sql stable security definer set search_path = public as $$
  select public.debate_penalty(p.user_id), case when not p.is_ban then p.until end
  from public.debate_penalties p where p.user_id = auth.uid() and public.debate_penalty(p.user_id) is not null
$$;

create or replace function public.assert_can_debate() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public.assert_can_write();
begin
  if not public.debates_on(uid) then raise exception 'debates_off'; end if;
  if public.global_restriction(uid) is not null then
    raise exception '%', public.global_restriction(uid);
  end if;
  if public.debate_penalty(uid) is not null then raise exception '%', public.debate_penalty(uid); end if;
  return uid;
end $$;

create or replace function public.assert_can_take_part() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public.assert_can_write();
begin
  if not public.debates_on(uid) then raise exception 'debates_off'; end if;
  if public.global_restriction(uid) = 'banned' then raise exception 'banned'; end if;
  if public.debate_penalty(uid) is not null then raise exception '%', public.debate_penalty(uid); end if;
  return uid;
end $$;

-- The same answer as for anyone else who can't be asked. People asking for themselves are refused sooner,
-- with the real reason.
create function public.refuse_penalised_request() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.debate_penalty(new.user_id) is not null then raise exception 'cannot_invite'; end if;
  return new;
end $$;
create trigger refuse_penalised_request before insert on public.debate_requests
  for each row execute function public.refuse_penalised_request();

-- ---------- taking someone off a team ----------
alter table public.debate_members add column was_removed boolean not null default false;

-- As in 20261215000021, and a team can now remove someone. A removed person's row always stays, even before the
-- start: it stops them coming back, and lets them keep reading a hidden debate.
drop function public.drop_member(uuid, uuid);
create function public.drop_member(did uuid, uid uuid, how text default 'left') returns void
language plpgsql security definer set search_path = public as $$
declare
  d public.debates;
  m public.debate_members;
begin
  select * into d from public.debates where id = did for update;
  select * into m from public.debate_members where debate_id = did and user_id = uid and left_at is null;
  if not found or d.phase in ('closed', 'cancelled') then return; end if;

  if d.phase = 'upcoming' and how <> 'removed' then
    if d.owner_id = uid then
      perform public.cancel_upcoming(did, uid);
      return;
    end if;
    delete from public.debate_members where debate_id = did and user_id = uid;
    -- They're no longer invited either, which matters for a hidden debate.
    update public.debate_requests set status = 'withdrawn'
    where debate_id = did and user_id = uid and status = 'accepted';
  else
    update public.debate_members set left_at = now(), role = 'member', was_removed = (how = 'removed')
    where debate_id = did and user_id = uid;
  end if;

  perform public.inbox_notify(t.user_id, case when how = 'removed' then 'member_removed' else 'member_left' end, did,
                              jsonb_build_object('name', p.display_name))
  from public.debate_members t, public.profiles p
  where p.id = uid and t.debate_id = did and t.side = m.side and t.left_at is null;
  if m.role = 'captain' then perform public.pick_captain(did, m.side, false); end if;

  if d.phase <> 'upcoming'
     and not exists (select 1 from public.debate_members x where x.debate_id = did and x.left_at is null) then
    perform public.close_debate(did, 'no_winner');
  end if;
end $$;

create function public.remove_from_debates(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare did uuid;
begin
  -- Always in the same order, so two of these at once can't each hold a debate the other wants.
  for did in
    select m.debate_id from public.debate_members m join public.debates d on d.id = m.debate_id
    where m.user_id = uid and m.left_at is null and d.phase in ('upcoming', 'running', 'closing')
    order by m.debate_id
  loop
    perform public.drop_member(did, uid);
  end loop;
  update public.debate_requests set status = 'withdrawn' where user_id = uid and status = 'pending';
end $$;

-- A site-wide ban keeps them out of debates as long as it lasts, so it takes them off their teams too.
create function public.banned_from_site() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.remove_from_debates(new.user_id);
  return new;
end $$;
create trigger banned_from_site after insert or update of banned on public.global_restrictions
  for each row when (new.banned) execute function public.banned_from_site();

-- ---------- giving and lifting ----------
create function public.apply_debate_penalty(uid uuid, kind text) returns void
language plpgsql security definer set search_path = public as $$
declare ends timestamptz := case when kind = 'probation' then now() + interval '30 days' end;
begin
  if kind is null or kind not in ('probation', 'ban') then raise exception 'forbidden'; end if;
  -- Waits for anyone else giving this person a penalty. Its own lock: assert_has_room() takes the other one
  -- while already holding a debate.
  perform pg_advisory_xact_lock(hashtextextended('penalty:' || uid::text, 0));
  if public.debate_penalty(uid) = 'debate_ban' then raise exception 'already_banned'; end if;
  insert into public.debate_penalties (user_id, is_ban, until) values (uid, kind = 'ban', ends)
  on conflict (user_id) do update set is_ban = excluded.is_ban, until = excluded.until, given_at = now();
  insert into public.notices (user_id, kind, message)
  select p.id, 'warning',
    case when kind = 'ban' then 'A moderator has banned you from debates. '
         else 'A moderator has put you on probation from debates until '
              || to_char(ends at time zone p.timezone, 'FMDD FMMonth YYYY') || '. ' end
    || 'You can still read them, but you can''t start, join or comment on one.'
  from public.profiles p where p.id = uid;
  perform public.remove_from_debates(uid);
end $$;

create function public.lift_debate_penalty(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.assert_can_write();
begin
  if not public.is_site_admin(me) or uid = me then raise exception 'forbidden'; end if;
  if public.debate_penalty(uid) is null then return; end if;
  delete from public.debate_penalties where user_id = uid;
  insert into public.notices (user_id, kind, message) values (uid, 'info', 'You can take part in debates again.');
  perform public.log_debate_action(null, 'lift', me, public.username_of(uid));
end $$;

revoke execute on function
  public.log_debate_action(uuid, text, uuid, text), public.debate_penalty(uuid), public.my_debate_penalty(),
  public.refuse_penalised_request(), public.drop_member(uuid, uuid, text), public.remove_from_debates(uuid),
  public.banned_from_site(), public.apply_debate_penalty(uuid, text), public.lift_debate_penalty(uuid)
from public, anon, authenticated;
grant execute on function public.my_debate_penalty(), public.lift_debate_penalty(uuid) to authenticated;
