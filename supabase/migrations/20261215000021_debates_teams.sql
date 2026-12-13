-- Debates: who is on which side. Every function locks the debate first, so two people acting at once can't
-- both take the last seat.

-- Like assert_can_debate(), but a muted person can still finish the debates they're in.
create function public.assert_can_take_part() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public.assert_can_write();
begin
  if not public.debates_on(uid) then raise exception 'debates_off'; end if;
  if public.global_restriction(uid) = 'banned' then raise exception 'banned'; end if;
  return uid;
end $$;

create function public.debate_captain(did uuid, side text) returns uuid
language sql stable security definer set search_path = public as $$
  select m.user_id from public.debate_members m
  where m.debate_id = did and m.side = debate_captain.side and m.role = 'captain' and m.left_at is null
$$;

create function public.debate_seats_taken(did uuid, side text) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.debate_members m
  where m.debate_id = did and m.side = debate_seats_taken.side and m.left_at is null
$$;

create function public.assert_not_started(d public.debates) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if d.phase <> 'upcoming' or d.starts_at <= now() then raise exception 'debate_started'; end if;
end $$;

-- A side's captain answers for it. Until it has one, the owner does, so whoever captains it has been checked.
create function public.can_answer_for_side(did uuid, side text, uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.debate_captain(did, side),
                  (select owner_id from public.debates where id = did)) = uid
$$;

-- ---------- ending ----------
create function public.close_debate(did uuid, outcome text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.debate_requests set status = 'withdrawn' where debate_id = did and status = 'pending';
  update public.debates set phase = 'closed', outcome = close_debate.outcome, deadline = null, closed_at = now()
  where id = did;
  perform public.inbox_notify(m.user_id, 'result', did, jsonb_build_object('outcome', close_debate.outcome))
  from public.debate_members m where m.debate_id = did and m.left_at is null;
end $$;

-- The longest-standing member, or anyone at random when a side starts without its captain.
create function public.pick_captain(did uuid, side text, at_random boolean) returns void
language plpgsql security definer set search_path = public as $$
declare chosen uuid;
begin
  select m.user_id into chosen from public.debate_members m
  where m.debate_id = did and m.side = pick_captain.side and m.left_at is null
  order by case when at_random then random() end, m.joined_at, m.user_id limit 1;
  if chosen is null then return; end if;
  update public.debate_members set role = 'captain' where debate_id = did and user_id = chosen;
  perform public.inbox_notify(chosen, 'became_captain', did);
end $$;

-- Someone goes: they left, or their account was deleted.
create function public.drop_member(did uuid, uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  d public.debates;
  m public.debate_members;
begin
  select * into d from public.debates where id = did for update;
  select * into m from public.debate_members where debate_id = did and user_id = uid and left_at is null;
  if not found or d.phase in ('closed', 'cancelled') then return; end if;

  if d.phase = 'upcoming' then
    if d.owner_id = uid then
      perform public.cancel_upcoming(did, uid);
      return;
    end if;
    delete from public.debate_members where debate_id = did and user_id = uid;
    -- They're no longer invited either, which matters for a hidden debate.
    update public.debate_requests set status = 'withdrawn'
    where debate_id = did and user_id = uid and status = 'accepted';
  else
    update public.debate_members set left_at = now(), role = 'member' where debate_id = did and user_id = uid;
  end if;

  perform public.inbox_notify(t.user_id, 'member_left', did, jsonb_build_object('name', p.display_name))
  from public.debate_members t, public.profiles p
  where p.id = uid and t.debate_id = did and t.side = m.side and t.left_at is null;
  if m.role = 'captain' then perform public.pick_captain(did, m.side, false); end if;

  if d.phase <> 'upcoming'
     and not exists (select 1 from public.debate_members x where x.debate_id = did and x.left_at is null) then
    perform public.close_debate(did, 'no_winner');
  end if;
end $$;

-- As in 20261214000018, and now they leave their unfinished debates too.
create or replace function public.keep_former_author() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  former uuid := gen_random_uuid();
  did uuid;
begin
  update public.posts set former_author_id = former where author_id = old.id;
  update public.comments set former_author_id = former where author_id = old.id;
  insert into public.former_blocks (blocker_id, former_author_id)
  select blocker_id, former from public.blocks where blocked_id = old.id;
  for did in
    select m.debate_id from public.debate_members m join public.debates d on d.id = m.debate_id
    where m.user_id = old.id and m.left_at is null and d.phase in ('upcoming', 'running', 'closing')
    order by m.debate_id
  loop
    perform public.drop_member(did, old.id);
  end loop;
  return old;
end $$;

-- ---------- asking people in ----------
create function public.invite_to_debate(debate_id uuid, username text, side text, as_captain boolean) returns void
language plpgsql security definer set search_path = public as $$
#variable_conflict use_variable
declare
  uid uuid := public.assert_can_debate();
  d public.debates := public.lock_debate(debate_id, uid);
  target uuid;
begin
  perform public.assert_not_started(d);
  if side is null or side not in ('affirmative', 'negative') then raise exception 'invalid_side'; end if;
  as_captain := coalesce(as_captain, false);
  if as_captain then
    if d.owner_id is distinct from uid or side = d.owner_side then raise exception 'forbidden'; end if;
    if public.debate_captain(d.id, side) is not null
       or exists (select 1 from public.debate_requests r
                  where r.debate_id = d.id and r.as_captain and r.status = 'pending') then
      raise exception 'captain_reserved';
    end if;
  elsif d.owner_id is distinct from uid and public.debate_captain(d.id, side) is distinct from uid then
    raise exception 'forbidden';
  end if;

  -- One answer for every reason a person can't be asked, so it never reveals that they blocked you.
  select p.id into target from public.profiles p
  where p.username = lower(ltrim(trim(username), '@')) and p.id <> uid and not p.is_demo
    and public.global_restriction(p.id) is distinct from 'banned'
    and (not d.is_test or public.is_debate_tester(p.id))
    and not exists (select 1 from public.blocks b where b.blocker_id = p.id and b.blocked_id = uid)
    and not exists (select 1 from public.debate_members m where m.debate_id = d.id and m.user_id = p.id)
    and not exists (select 1 from public.debate_requests r where r.debate_id = d.id and r.user_id = p.id
                    and r.kind <> 'join' and r.status = 'declined');
  if target is null then raise exception 'cannot_invite'; end if;
  if exists (select 1 from public.debate_requests r
             where r.debate_id = d.id and r.user_id = target and r.status = 'pending') then
    raise exception 'already_asked';
  end if;
  if public.debate_seats_taken(d.id, side)
     + (select count(*) from public.debate_requests r
        where r.debate_id = d.id and r.side = side and r.kind <> 'join' and r.status = 'pending') >= d.team_size then
    raise exception 'side_full';
  end if;
  insert into public.debate_requests (debate_id, user_id, side, kind, as_captain)
  values (d.id, target, side, case when d.is_private then 'invite' else 'call_out' end, as_captain);
end $$;

create function public.request_to_join(debate_id uuid, side text, reason text) returns void
language plpgsql security definer set search_path = public as $$
#variable_conflict use_variable
declare
  uid uuid := public.assert_can_debate();
  d public.debates := public.lock_debate(debate_id, uid);
begin
  if d.is_private then raise exception 'invite_only'; end if;
  perform public.assert_not_started(d);
  if side is null or side not in ('affirmative', 'negative') then raise exception 'invalid_side'; end if;
  reason := trim(coalesce(reason, ''));
  if reason = '' then raise exception 'reason_required'; end if;
  if char_length(reason) > 300 then raise exception 'reason_too_long'; end if;
  if exists (select 1 from public.debate_members m where m.debate_id = d.id and m.user_id = uid) then
    raise exception 'already_in';
  end if;
  if exists (select 1 from public.debate_requests r
             where r.debate_id = d.id and r.user_id = uid and r.status = 'pending') then
    raise exception 'already_asked';
  end if;
  -- The captain blocked them, or this side already said no.
  if exists (select 1 from public.blocks b
             where b.blocker_id = public.debate_captain(d.id, side) and b.blocked_id = uid)
     or exists (select 1 from public.debate_requests r where r.debate_id = d.id and r.user_id = uid
                and r.kind = 'join' and r.side = side and r.status = 'declined') then
    raise exception 'cannot_join';
  end if;
  if public.debate_seats_taken(d.id, side) >= d.team_size then raise exception 'side_full'; end if;
  perform public.assert_has_room(uid);
  insert into public.debate_requests (debate_id, user_id, side, kind, reason) values (d.id, uid, side, 'join', reason);
end $$;

-- ---------- answering ----------
create function public.answer_request(request_id uuid, accept boolean, drop_call_out boolean default false)
returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_take_part();
  d public.debates;
  r public.debate_requests;
begin
  d := public.lock_debate((select q.debate_id from public.debate_requests q where q.id = request_id), uid);
  select * into r from public.debate_requests q where q.id = request_id;
  if (case when r.kind = 'join' then public.can_answer_for_side(d.id, r.side, uid) else r.user_id = uid end) is not true then
    raise exception 'forbidden';
  end if;
  if r.status <> 'pending' then raise exception 'request_gone'; end if;
  perform public.assert_not_started(d);

  if not coalesce(accept, false) then
    update public.debate_requests q set status = 'declined' where q.id = r.id;
    if r.kind = 'join' then
      if d.owner_id = uid and r.side <> d.owner_side then
        update public.debates set declined_count = declined_count + 1 where id = d.id;
      end if;
      perform public.inbox_notify(r.user_id, 'request_declined', d.id);
    else
      perform public.inbox_notify(
        case when r.as_captain then d.owner_id else coalesce(public.debate_captain(d.id, r.side), d.owner_id) end,
        'call_out_declined', d.id,
        jsonb_build_object('name', (select display_name from public.profiles where id = uid)));
    end if;
    return;
  end if;

  if public.debate_seats_taken(d.id, r.side) >= d.team_size then raise exception 'side_full'; end if;
  if r.kind = 'join' then
    if public.global_restriction(r.user_id) is not null then raise exception 'they_cannot_join'; end if;
    begin
      perform public.assert_has_room(r.user_id);
    exception when raise_exception then
      raise exception 'they_have_too_many';
    end;
    -- An unanswered call-out doesn't hold a seat, but whoever gives the last one away is told first.
    if public.debate_seats_taken(d.id, r.side) + 1 >= d.team_size
       and exists (select 1 from public.debate_requests q where q.debate_id = d.id and q.side = r.side
                   and q.kind <> 'join' and q.status = 'pending') then
      if not coalesce(drop_call_out, false) then raise exception 'would_drop_call_out'; end if;
      perform public.inbox_notify(q.user_id, 'call_out_withdrawn', d.id) from public.debate_requests q
      where q.debate_id = d.id and q.side = r.side and q.kind <> 'join' and q.status = 'pending';
      update public.debate_requests q set status = 'withdrawn'
      where q.debate_id = d.id and q.side = r.side and q.kind <> 'join' and q.status = 'pending';
    end if;
  else
    perform public.assert_can_debate();
    perform public.assert_has_room(uid);
  end if;

  update public.debate_requests q set status = 'accepted' where q.id = r.id;
  insert into public.debate_members (debate_id, user_id, side, role)
  values (d.id, r.user_id, r.side, case when r.as_captain then 'captain' else 'member' end);
  if r.kind = 'join' then perform public.inbox_notify(r.user_id, 'request_accepted', d.id); end if;
end $$;

-- Your own request to join, or a call-out or invite from your side.
create function public.withdraw_request(request_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_write();
  d public.debates;
  r public.debate_requests;
begin
  d := public.lock_debate((select q.debate_id from public.debate_requests q where q.id = request_id), uid);
  select * into r from public.debate_requests q where q.id = request_id;
  if (case when r.kind = 'join' then r.user_id = uid
          else d.owner_id = uid or (not r.as_captain and public.debate_captain(d.id, r.side) = uid) end) is not true then
    raise exception 'forbidden';
  end if;
  if r.status <> 'pending' then raise exception 'request_gone'; end if;
  update public.debate_requests q set status = 'withdrawn' where q.id = r.id;
  if r.kind <> 'join' then perform public.inbox_notify(r.user_id, 'call_out_withdrawn', d.id); end if;
end $$;

create function public.leave_debate(debate_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_write();
  d public.debates := public.lock_debate(leave_debate.debate_id, uid);
begin
  if d.phase not in ('upcoming', 'running', 'closing')
     or not exists (select 1 from public.debate_members m
                    where m.debate_id = d.id and m.user_id = uid and m.left_at is null) then
    raise exception 'forbidden';
  end if;
  perform public.drop_member(d.id, uid);
end $$;

-- ---------- view ----------
-- Call-outs are public. Join requests are for whoever answers them; invites for whoever sent them.
create view public.debate_open_requests as
select r.id, r.debate_id, r.user_id, p.username, p.display_name, r.side, r.kind, r.as_captain, r.reason,
       r.created_at, (r.user_id = auth.uid()) as is_mine, side_is_mine.yes as i_answer_for_side
from public.debate_requests r
join public.debates d on d.id = r.debate_id
join public.profiles p on p.id = r.user_id
cross join lateral (
  select coalesce(
    (select m.user_id from public.debate_members m
     where m.debate_id = r.debate_id and m.side = r.side and m.role = 'captain' and m.left_at is null),
    d.owner_id) = auth.uid() as yes
) side_is_mine
where r.status = 'pending' and public.i_can_read_debate(r.debate_id)
  and (r.kind = 'call_out' or r.user_id = auth.uid() or side_is_mine.yes or (r.kind = 'invite' and d.owner_id = auth.uid()));
revoke all on public.debate_open_requests from anon, authenticated;
grant select on public.debate_open_requests to authenticated;

revoke execute on function
  public.assert_can_take_part(), public.debate_captain(uuid, text), public.debate_seats_taken(uuid, text),
  public.assert_not_started(public.debates), public.can_answer_for_side(uuid, text, uuid),
  public.close_debate(uuid, text), public.pick_captain(uuid, text, boolean), public.drop_member(uuid, uuid),
  public.invite_to_debate(uuid, text, text, boolean), public.request_to_join(uuid, text, text),
  public.answer_request(uuid, boolean, boolean), public.withdraw_request(uuid), public.leave_debate(uuid)
from public, anon, authenticated;
grant execute on function
  public.invite_to_debate(uuid, text, text, boolean), public.request_to_join(uuid, text, text),
  public.answer_request(uuid, boolean, boolean), public.withdraw_request(uuid), public.leave_debate(uuid)
to authenticated;
