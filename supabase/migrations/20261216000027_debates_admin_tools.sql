-- Debates: what site admins can do to one. Restart it, go back to a point, close it, or take something down.

-- 'stopped': a moderator closed it.
alter table public.debates drop constraint debates_outcome_check;
alter table public.debates add constraint debates_outcome_check check (outcome in
  ('no_opponent', 'affirmative_won', 'negative_won', 'completed', 'no_winner', 'stopped'));

-- 'undone' by a restart or going back: it's as if it was never sent. 'taken_down': its place says so.
-- The words stay for the log, until an admin deletes them for good.
alter table public.debate_points
  add column removal text check (removal in ('undone', 'taken_down')),
  add column removed_by_action uuid references public.debate_actions (id) on delete set null,
  alter column body drop not null;
alter table public.debate_comments
  add column removed_by_action uuid references public.debate_actions (id) on delete set null;
create index debate_points_action on public.debate_points (removed_by_action);
create index debate_comments_action on public.debate_comments (removed_by_action);

create function public.lock_to_moderate(did uuid, uid uuid) returns public.debates
language plpgsql security definer set search_path = public as $$
declare d public.debates;
begin
  select * into d from public.debates where id = did for update;
  if not public.is_site_admin(uid) then raise exception 'forbidden'; end if;
  if d.id is null then raise exception 'debate_not_found'; end if;
  if not public.can_moderate_debate(did, uid) then raise exception 'forbidden'; end if;
  return d;
end $$;

-- ---------- going back ----------
-- Undoes every point from a turn on, and starts that turn again with its full time.
create function public.rewind_debate(d public.debates, to_turn int, act text, uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare aid uuid;
begin
  if d.phase not in ('running', 'closing') then raise exception 'debate_over'; end if;
  -- With nobody to write, the turn would only run out.
  if public.debate_seats_taken(d.id, 'affirmative') = 0 or public.debate_seats_taken(d.id, 'negative') = 0 then
    raise exception 'side_empty';
  end if;
  aid := public.log_debate_action(d.id, act, uid);
  update public.debate_points set removed_at = coalesce(removed_at, now()), removal = 'undone',
    removed_by_action = coalesce(removed_by_action, aid)
  where debate_id = d.id and turn_no >= to_turn and removal is distinct from 'undone';
  delete from public.debate_drafts where debate_id = d.id;
  delete from public.debate_draft_versions where debate_id = d.id;
  perform public.start_turn(d.id, to_turn);
  perform public.inbox_notify(m.user_id, case when act = 'restart' then 'debate_restarted' else 'debate_rolled_back' end,
                              d.id, jsonb_build_object('side', public.turn_side(to_turn), 'turn', to_turn))
  from public.debate_members m where m.debate_id = d.id and m.left_at is null;
end $$;

create function public.restart_debate(debate_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_write();
  d public.debates := public.lock_to_moderate(restart_debate.debate_id, uid);
begin
  perform public.rewind_debate(d, 1, 'restart', uid);
end $$;

create function public.rollback_debate(point_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_write();
  d public.debates;
  p public.debate_points;
begin
  d := public.lock_to_moderate((select x.debate_id from public.debate_points x where x.id = rollback_debate.point_id), uid);
  select * into p from public.debate_points x where x.id = rollback_debate.point_id;
  if p.removal = 'undone' then raise exception 'already_removed'; end if;
  if p.turn_no = 7 then raise exception 'forbidden'; end if;
  perform public.rewind_debate(d, p.turn_no, 'rollback', uid);
end $$;

create function public.stop_debate(debate_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_write();
  d public.debates := public.lock_to_moderate(stop_debate.debate_id, uid);
begin
  if d.phase not in ('running', 'closing') then raise exception 'debate_over'; end if;
  perform public.log_debate_action(d.id, 'close', uid);
  perform public.close_debate(d.id, 'stopped');
end $$;

-- ---------- taking down ----------
-- A point or comment goes without touching the turn or the clock. A whole debate goes for everyone.
create function public.take_down_in_debate(kind text, id uuid) returns void
language plpgsql security definer set search_path = public as $$
#variable_conflict use_variable
declare
  uid uuid := public.assert_can_write();
  d public.debates;
  p public.debate_points;
  c public.debate_comments;
begin
  d := public.lock_to_moderate(
    case kind when 'point' then (select x.debate_id from public.debate_points x where x.id = id)
              when 'comment' then (select x.debate_id from public.debate_comments x where x.id = id)
              when 'debate' then id end, uid);
  if kind = 'point' then
    select * into p from public.debate_points x where x.id = id;
    if p.removed_at is not null then raise exception 'already_removed'; end if;
    -- Nobody but their own side can see one until the debate closes.
    if p.turn_no = 7 and d.phase <> 'closed' then raise exception 'forbidden'; end if;
    update public.debate_points x set removed_at = now(), removal = 'taken_down',
      removed_by_action = public.log_debate_action(d.id, 'take_down', uid, public.username_of(p.author_id))
    where x.id = id;
  elsif kind = 'comment' then
    select * into c from public.debate_comments x where x.id = id;
    if c.removed_at is not null or c.body is null then raise exception 'already_removed'; end if;
    update public.debate_comments x set removed_at = now(),
      removed_by_action = public.log_debate_action(d.id, 'take_down', uid, public.username_of(c.author_id))
    where x.id = id;
  else
    if d.removed_at is not null or d.phase = 'cancelled' then raise exception 'already_removed'; end if;
    perform public.log_debate_action(d.id, 'take_down', uid, public.username_of(d.owner_id));
    perform public.inbox_notify(u.user_id, 'debate_taken_down', d.id) from (
      select m.user_id from public.debate_members m where m.debate_id = d.id and m.left_at is null
      union
      select r.user_id from public.debate_requests r where r.debate_id = d.id and r.status = 'pending'
    ) u;
    update public.debate_requests r set status = 'withdrawn' where r.debate_id = d.id and r.status = 'pending';
    update public.debates x set removed_at = now(), phase = 'closed', deadline = null,
      outcome = case when d.phase = 'closed' then d.outcome else 'stopped' end, closed_at = coalesce(d.closed_at, now())
    where x.id = d.id;
  end if;
end $$;

-- After a report, for good: only the report keeps a copy.
create function public.delete_reported(report_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_write();
  r public.debate_reports := public.take_report(delete_reported.report_id, uid);
  d public.debates;
begin
  if r.kind not in ('statement', 'point', 'comment') then raise exception 'forbidden'; end if;
  if r.debate_id is null then raise exception 'already_removed'; end if;
  d := public.lock_to_moderate(r.debate_id, uid);
  if r.kind = 'statement' then
    if d.phase not in ('closed', 'cancelled') then raise exception 'debate_not_over'; end if;
    perform public.log_debate_action(null, 'delete', uid, r.target_username);
    delete from public.debates where id = d.id;
    return;
  end if;
  -- Its team couldn't send another, so a closing statement waits until the debate closes.
  if d.phase <> 'closed' and exists (select 1 from public.debate_points p where p.id = r.point_id and p.turn_no = 7) then
    raise exception 'debate_not_over';
  end if;
  perform public.log_debate_action(d.id, 'delete', uid, r.target_username);
  if r.kind = 'point' then
    update public.debate_points set body = null, removed_at = coalesce(removed_at, now()),
      removal = coalesce(removal, 'taken_down')
    where id = r.point_id;
    delete from public.debate_comments where point_id = r.point_id;
  else
    update public.debate_comments set body = null, deleted_at = coalesce(deleted_at, now()) where id = r.comment_id;
  end if;
end $$;

-- ---------- views ----------
-- As in 20261215000022. A point that was taken down leaves its place, without the words.
create or replace view public.debate_points_view as
select p.id, p.debate_id, p.side, p.turn_no, public.turn_round(p.turn_no) as round,
       case when p.removed_at is null then p.body else '' end as body,
       p.author_id, coalesce(a.display_name, 'Former user') as author_name, a.username as author_username,
       case when p.was_approved then coalesce(b.display_name, 'Former user') end as approved_name, p.sent_at,
       (p.removed_at is not null) as is_taken_down
from public.debate_points p
join public.debates d on d.id = p.debate_id
left join public.profiles a on a.id = p.author_id
left join public.profiles b on b.id = p.approved_by
where (p.removed_at is null or p.removal = 'taken_down') and public.i_can_read_debate(p.debate_id)
  and (p.turn_no < 7 or d.phase = 'closed'
       or exists (select 1 from public.debate_members m where m.debate_id = p.debate_id and m.side = p.side
                  and m.user_id = auth.uid() and m.left_at is null));

-- As in 20261215000023. One that was taken down looks like one its writer deleted.
create or replace view public.debate_comments_view as
select c.id, c.debate_id, c.point_id, case when c.removed_at is null then c.body end as body,
       (c.deleted_at is not null or c.removed_at is not null) as deleted,
       c.author_id, coalesce(a.display_name, 'Former user') as author_name, a.username as author_username, c.created_at
from public.debate_comments c
join public.debate_points p on p.id = c.point_id
left join public.profiles a on a.id = c.author_id
where p.removed_at is null and public.i_can_read_debate(c.debate_id)
  and ((c.deleted_at is null and c.removed_at is null) or c.author_id = auth.uid())
  and not exists (select 1 from public.blocks b where b.blocker_id = auth.uid() and b.blocked_id = c.author_id)
  and not exists (select 1 from public.former_blocks fb
                  where fb.blocker_id = auth.uid() and fb.former_author_id = c.former_author_id);

-- A hidden debate's words are in the log only while the admin could open it.
create view public.debate_action_log as
select a.id, a.action, a.actor_username, a.target_username, a.created_at, a.debate_id,
       case when public.i_can_moderate_debate(a.debate_id) then d.statement end as statement
from public.debate_actions a
left join public.debates d on d.id = a.debate_id
where public.am_site_admin() and public.i_can_use_debates();

create view public.debate_removed_text as
select p.id, p.removed_by_action as action_id, 'point'::text as kind, p.side, p.turn_no, p.body
from public.debate_points p
where p.removed_by_action is not null and p.body is not null
  and public.am_site_admin() and public.i_can_moderate_debate(p.debate_id)
union all
select c.id, c.removed_by_action, 'comment', p.side, p.turn_no, c.body
from public.debate_comments c
join public.debate_points p on p.id = c.point_id
where c.removed_by_action is not null and c.body is not null
  and public.am_site_admin() and public.i_can_moderate_debate(c.debate_id);

revoke all on public.debate_action_log, public.debate_removed_text from anon, authenticated;
grant select on public.debate_action_log, public.debate_removed_text to authenticated;

revoke execute on function
  public.lock_to_moderate(uuid, uuid), public.rewind_debate(public.debates, int, text, uuid),
  public.restart_debate(uuid), public.rollback_debate(uuid), public.stop_debate(uuid),
  public.take_down_in_debate(text, uuid), public.delete_reported(uuid)
from public, anon, authenticated;
grant execute on function
  public.restart_debate(uuid), public.rollback_debate(uuid), public.stop_debate(uuid),
  public.take_down_in_debate(text, uuid), public.delete_reported(uuid)
to authenticated;
