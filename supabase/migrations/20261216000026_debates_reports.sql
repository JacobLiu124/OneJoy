-- Debates: reports, and what site admins can see. Kept apart from public.reports, which is about posts.

-- Set when a moderator takes the whole debate down: from then on nobody can read it.
alter table public.debates add column removed_at timestamptz;
-- The same for one comment.
alter table public.debate_comments add column removed_at timestamptz;

-- The text and names are copied and every link can go, so a report outlives what it's about.
create table public.debate_reports (
  id uuid primary key default gen_random_uuid(),
  debate_id uuid references public.debates (id) on delete set null,
  -- 'removal' is a team's vote, sent here so an admin can decide whether it was trolling.
  kind text not null check (kind in ('statement', 'point', 'comment', 'person', 'removal')),
  thing_id uuid not null, -- the debate, point, comment or person: groups reports about the same thing
  point_id uuid references public.debate_points (id) on delete set null,
  comment_id uuid references public.debate_comments (id) on delete set null,
  reporter_id uuid references public.profiles (id) on delete set null,
  reporter_username text not null,
  target_user_id uuid references public.profiles (id) on delete set null,
  target_username text not null,
  snapshot text not null default '',
  reason text check (reason in ('spam', 'harassment', 'inappropriate', 'other')),
  note text check (char_length(note) <= 500),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz
);
create index debate_reports_open on public.debate_reports (debate_id) where status = 'open';
create index debate_reports_thing on public.debate_reports (thing_id);
create index debate_reports_point on public.debate_reports (point_id);
create index debate_reports_comment on public.debate_reports (comment_id);
create index debate_reports_target on public.debate_reports (target_user_id);
create index debate_reports_reporter on public.debate_reports (reporter_id);
create index debate_reports_resolver on public.debate_reports (resolved_by);
alter table public.debate_reports enable row level security;
revoke all on public.debate_reports from anon, authenticated;

-- ---------- who can see and do what ----------
create function public.has_open_report(did uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.debate_reports where debate_id = did and status = 'open')
$$;

-- As in 20261215000020. Now a report opens a hidden debate to site admins until it's dealt with, and a debate
-- that was taken down is closed to everyone.
create or replace function public.can_read_debate(did uuid, uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.debates d
    where d.id = did and d.phase <> 'cancelled' and d.removed_at is null and public.debates_on(uid)
      and (not d.is_test or public.is_debate_tester(uid))
      and (not d.is_hidden
           or exists (select 1 from public.debate_members m where m.debate_id = d.id and m.user_id = uid)
           or exists (select 1 from public.debate_requests r where r.debate_id = d.id and r.user_id = uid
                      and r.status in ('pending', 'accepted'))
           or (public.is_site_admin(uid) and public.has_open_report(d.id))))
$$;

-- Not the same as reading it: someone may still need a penalty after their debate is taken down.
create function public.can_moderate_debate(did uuid, uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_site_admin(uid) and public.debates_on(uid) and exists (
    select 1 from public.debates d
    where d.id = did and (not d.is_test or public.is_debate_tester(uid))
      and (not d.is_hidden or public.has_open_report(d.id)
           or exists (select 1 from public.debate_members m where m.debate_id = d.id and m.user_id = uid)))
$$;

create function public.i_can_moderate_debate(did uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_moderate_debate(did, auth.uid())
$$;

-- ---------- reporting ----------
-- `target` is the point, comment or person, and nothing for the debate's own statement.
create function public.report_debate(debate_id uuid, kind text, target uuid, reason text, note text) returns void
language plpgsql security definer set search_path = public as $$
#variable_conflict use_variable
declare
  uid uuid := public.assert_can_write();
  d public.debates;
  p public.debate_points;
  c public.debate_comments;
  whose uuid;
  copy text := '';
begin
  if not public.debates_on(uid) then raise exception 'debates_off'; end if;
  d := public.lock_debate(debate_id, uid);
  note := nullif(trim(note), '');
  if reason is null or reason not in ('spam', 'harassment', 'inappropriate', 'other') then
    raise exception 'reason_required';
  end if;
  if char_length(note) > 500 then raise exception 'too_many_characters'; end if;

  if kind = 'statement' then
    target := d.id;
    whose := d.owner_id;
    copy := concat_ws(E'\n\n', d.statement, d.background);
  elsif kind = 'point' then
    select * into p from public.debate_points x where x.id = target and x.debate_id = d.id and x.removed_at is null;
    -- A closing statement isn't there for the other side until the debate closes.
    if p.id is null or (p.turn_no = 7 and d.phase <> 'closed' and public.my_side_in(d.id, uid) is distinct from p.side) then
      raise exception 'forbidden';
    end if;
    whose := p.author_id;
    copy := p.body;
  elsif kind = 'comment' then
    select x.* into c from public.debate_comments x join public.debate_points y on y.id = x.point_id
    where x.id = target and x.debate_id = d.id and x.body is not null and y.removed_at is null;
    if c.id is null then raise exception 'forbidden'; end if;
    whose := c.author_id;
    copy := c.body;
  elsif kind = 'person' then
    -- Anyone who is or was on a team, about anyone who is or was on one.
    if not (exists (select 1 from public.debate_members m where m.debate_id = d.id and m.user_id = uid)
            or public.can_moderate_debate(d.id, uid))
       or not exists (select 1 from public.debate_members m where m.debate_id = d.id and m.user_id = target) then
      raise exception 'forbidden';
    end if;
    if note is null then raise exception 'note_required'; end if;
    whose := target;
  else
    raise exception 'forbidden';
  end if;
  if whose = uid then raise exception 'forbidden'; end if;
  if exists (select 1 from public.debate_reports r where r.debate_id = d.id and r.kind = kind and r.thing_id = target
             and r.reporter_id = uid and r.status = 'open') then
    raise exception 'already_reported';
  end if;

  insert into public.debate_reports (debate_id, kind, thing_id, point_id, comment_id, reporter_id, reporter_username,
                                     target_user_id, target_username, snapshot, reason, note)
  values (d.id, kind, target, p.id, c.id, uid, public.username_of(uid), whose,
          coalesce(public.username_of(whose), 'Former user'), copy, reason, note);
end $$;

-- A hidden debate is closed to admins, so its teams' votes stay between them.
create function public.review_removal() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.debate_reports (debate_id, kind, thing_id, reporter_id, reporter_username, target_user_id,
                                     target_username, snapshot)
  select new.debate_id, 'removal', new.target_id, new.started_by, public.username_of(new.started_by), new.target_id,
         public.username_of(new.target_id), new.reason
  from public.debates d where d.id = new.debate_id and not d.is_hidden;
  return null;
end $$;
create trigger review_removal after update of status on public.debate_votes
  for each row when (new.status = 'passed' and old.status = 'open') execute function public.review_removal();

-- ---------- dealing with them ----------
-- Locks a report for the admin calling, or says why they can't have it. One lock covers every report about the
-- same thing, so two admins can't both deal with it.
create function public.take_report(report_id uuid, uid uuid) returns public.debate_reports
language plpgsql security definer set search_path = public as $$
declare r public.debate_reports;
begin
  perform pg_advisory_xact_lock(hashtextextended('report:' || x.thing_id::text, 0))
  from public.debate_reports x where x.id = report_id;
  select * into r from public.debate_reports x where x.id = report_id;
  -- Nobody judges a report about themselves.
  if r.id is null or not public.is_site_admin(uid) or not public.debates_on(uid) or r.target_user_id = uid then
    raise exception 'forbidden';
  end if;
  if r.status <> 'open' then raise exception 'report_handled'; end if;
  if r.debate_id is not null and not public.can_moderate_debate(r.debate_id, uid) then raise exception 'forbidden'; end if;
  return r;
end $$;

create function public.close_report(r public.debate_reports, uid uuid, verdict text) returns void
language sql security definer set search_path = public as $$
  update public.debate_reports x set status = verdict, resolved_by = uid, resolved_at = now()
  where x.status = 'open' and x.kind = r.kind and x.thing_id = r.thing_id
    and x.debate_id is not distinct from r.debate_id -- empty for them all once the debate is deleted
$$;

create function public.resolve_debate_report(report_id uuid, status text) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_write();
  r public.debate_reports := public.take_report(resolve_debate_report.report_id, uid);
begin
  if resolve_debate_report.status is null or resolve_debate_report.status not in ('resolved', 'dismissed') then
    raise exception 'forbidden';
  end if;
  perform public.close_report(r, uid, resolve_debate_report.status);
  if r.kind = 'removal' then perform public.log_debate_action(r.debate_id, 'no_penalty', uid, r.target_username); end if;
end $$;

create function public.penalise_from_report(report_id uuid, kind text) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_write();
  r public.debate_reports := public.take_report(penalise_from_report.report_id, uid);
begin
  if r.target_user_id is null then raise exception 'no_such_person'; end if;
  -- Already given for this. Giving it again would start the 30 days, and the red banner, over.
  if penalise_from_report.kind = 'probation' and public.debate_penalty(r.target_user_id) = 'debate_probation'
     and exists (select 1 from public.debate_penalties p where p.user_id = r.target_user_id and p.given_at >= r.created_at) then
    raise exception 'already_on_probation';
  end if;
  -- This locks every debate they're in, in order, so don't hold this report's debate first.
  perform public.apply_debate_penalty(r.target_user_id, penalise_from_report.kind);
  perform public.log_debate_action(r.debate_id, penalise_from_report.kind, uid, r.target_username);
  if r.kind = 'removal' then perform public.close_report(r, uid, 'resolved'); end if;
end $$;

-- Reports about the admin asking, which another admin has to look at. Only how many: not who sent them, or why.
create function public.debate_reports_for_others() returns int
language sql stable security definer set search_path = public as $$
  select count(distinct (debate_id, kind, thing_id))::int from public.debate_reports
  where status = 'open' and target_user_id = auth.uid()
    and public.is_site_admin(auth.uid()) and public.debates_on(auth.uid())
$$;

-- ---------- views ----------
create view public.debate_report_queue as
select r.id, r.debate_id, r.kind, r.thing_id, r.point_id, r.comment_id, r.reporter_username, r.target_user_id,
       r.target_username, r.snapshot, r.reason, r.note, r.created_at,
       d.statement, d.phase, d.turn_no, d.is_hidden,
       coalesce(public.i_can_read_debate(d.id), false) as can_open,
       (select count(distinct m.side) = 2 from public.debate_members m
        where m.debate_id = d.id and m.left_at is null) as both_sides_filled,
       -- Whether what was reported can still be taken down. 'gone': its writer deleted it. 'locked': a closing
       -- statement, which nobody else can see until the debate closes.
       case
         when r.kind in ('person', 'removal') then null
         when d.id is null or d.phase = 'cancelled' then 'gone'
         when d.removed_at is not null then 'down'
         when r.kind = 'statement' then 'up'
         when r.kind = 'point' then case
           when p.body is null then 'gone'
           when p.removed_at is not null then 'down'
           when p.turn_no = 7 and d.phase <> 'closed' then 'locked'
           else 'up' end
         when c.body is null then 'gone'
         when c.removed_at is not null then 'down'
         else 'up'
       end as thing_state
from public.debate_reports r
left join public.debates d on d.id = r.debate_id
left join public.debate_points p on p.id = r.point_id
left join public.debate_comments c on c.id = r.comment_id
where r.status = 'open' and public.am_site_admin() and public.i_can_use_debates()
  and r.target_user_id is distinct from auth.uid()
  and (d.id is null or public.i_can_moderate_debate(d.id));

create view public.debate_penalty_list as
select q.user_id, p.username, p.display_name, q.is_ban, q.until, q.given_at
from public.debate_penalties q
join public.profiles p on p.id = q.user_id
where public.am_site_admin() and public.i_can_use_debates() and (q.is_ban or q.until > now());

-- People who left or were removed, so their team can still report them. Not for readers.
create view public.debate_former_people as
select m.debate_id, m.user_id, p.username, p.display_name, m.side
from public.debate_members m
join public.profiles p on p.id = m.user_id
where m.left_at is not null and public.i_can_read_debate(m.debate_id)
  and (public.i_can_moderate_debate(m.debate_id)
       or exists (select 1 from public.debate_members me where me.debate_id = m.debate_id and me.user_id = auth.uid()));

create or replace view public.debate_list as
select
  d.id, d.statement, d.background, d.owner_id, o.display_name as owner_name, o.username as owner_username,
  d.owner_side, d.team_size, d.starts_at, d.turn_hours, d.is_private, d.is_hidden, d.phase, d.turn_no,
  d.deadline, d.outcome, d.declined_count, d.created_at, d.closed_at,
  seats.affirmative_count, seats.negative_count,
  case when me.left_at is null then me.side end as my_side,
  case when me.left_at is null then me.role end as my_role,
  (me.left_at is not null) as i_left,
  coalesce(me.was_removed, false) as i_was_removed,
  public.i_can_moderate_debate(d.id) as i_can_moderate,
  -- Open to this admin only because of a report, so it doesn't belong in their lists.
  (d.is_hidden and me.user_id is null
   and not exists (select 1 from public.debate_requests r where r.debate_id = d.id and r.user_id = auth.uid()
                   and r.status in ('pending', 'accepted'))) as only_by_report
from public.debates d
left join public.profiles o on o.id = d.owner_id
left join public.debate_members me on me.debate_id = d.id and me.user_id = auth.uid()
cross join lateral (
  select count(*) filter (where m.side = 'affirmative')::int as affirmative_count,
         count(*) filter (where m.side = 'negative')::int as negative_count
  from public.debate_members m where m.debate_id = d.id and m.left_at is null
) seats
where public.i_can_read_debate(d.id);

-- As in 20261215000023, with votes to cast and, for site admins, reports to look at.
create or replace view public.my_tasks as
select case when f.ready_by <> me.user_id and f.updated_by is distinct from me.user_id
            then 'approve_draft' else 'your_turn' end as kind,
       d.id as debate_id, d.statement, null::uuid as request_id, d.deadline as due_at,
       me.side, false as as_captain, null::text as name, null::text as reason
from public.debate_members me
join public.debates d on d.id = me.debate_id
left join public.debate_drafts f on f.debate_id = d.id and f.side = me.side and f.turn_no = d.turn_no
where me.user_id = auth.uid() and me.left_at is null and d.deadline > now()
  and ((d.phase = 'running' and me.side = case when d.turn_no % 2 = 1 then 'affirmative' else 'negative' end)
       or (d.phase = 'closing' and not exists (
             select 1 from public.debate_points p
             where p.debate_id = d.id and p.side = me.side and p.turn_no = 7 and p.removed_at is null)))
  -- Whoever wrote or marked a ready draft is waiting for a teammate, unless they could send it alone.
  and not (f.ready_by is not null and me.user_id in (f.ready_by, f.updated_by)
           and exists (select 1 from public.debate_members mate where mate.debate_id = d.id and mate.side = me.side
                       and mate.user_id <> me.user_id and mate.left_at is null)
           and not (me.role = 'captain' and d.deadline - now() <= interval '3 hours'))
  and public.i_can_read_debate(d.id)
union all
select 'invited', d.id, d.statement, r.id, d.starts_at, r.side, r.as_captain, o.display_name, null
from public.debate_requests r
join public.debates d on d.id = r.debate_id
left join public.profiles o on o.id = d.owner_id
where r.user_id = auth.uid() and r.status = 'pending' and r.kind <> 'join'
  and d.phase = 'upcoming' and d.starts_at > now() and public.i_can_read_debate(d.id)
union all
select 'join_request', r.debate_id, d.statement, r.id, d.starts_at, r.side, false, r.display_name, r.reason
from public.debate_open_requests r
join public.debates d on d.id = r.debate_id
where r.kind = 'join' and r.i_answer_for_side and d.phase = 'upcoming' and d.starts_at > now()
union all
select 'removal_vote', v.debate_id, d.statement, v.id, coalesce(d.deadline, d.starts_at), v.side, false, v.target_name,
       v.reason
from public.debate_open_votes v
join public.debates d on d.id = v.debate_id
where v.my_ballot is null
union all
select 'review_reports', q.debate_id, q.statement, null, coalesce(d.deadline, min(q.created_at)), null, false, null, null
from public.debate_report_queue q
join public.debates d on d.id = q.debate_id
group by q.debate_id, q.statement, d.deadline;

-- As in 20261215000023, without the words of a debate that was taken down.
create or replace view public.my_updates as
select i.id, i.kind, i.debate_id, case when d.removed_at is null then d.statement end as statement, i.data,
       null::text as message, i.created_at, i.read_at
from public.inbox_items i
left join public.debates d on d.id = i.debate_id
where i.user_id = auth.uid() and public.i_can_use_debates()
union all
select n.id, 'notice', null, null, '{}'::jsonb, n.message, n.created_at, n.acknowledged_at
from public.notices n
where n.user_id = auth.uid() and n.kind = 'info' and public.i_can_use_debates();

revoke all on public.debate_report_queue, public.debate_penalty_list, public.debate_former_people from anon, authenticated;
grant select on public.debate_report_queue, public.debate_penalty_list, public.debate_former_people to authenticated;

revoke execute on function
  public.has_open_report(uuid), public.can_moderate_debate(uuid, uuid), public.i_can_moderate_debate(uuid),
  public.report_debate(uuid, text, uuid, text, text), public.review_removal(), public.take_report(uuid, uuid),
  public.close_report(public.debate_reports, uuid, text), public.resolve_debate_report(uuid, text),
  public.penalise_from_report(uuid, text), public.debate_reports_for_others()
from public, anon, authenticated;
grant execute on function
  public.i_can_moderate_debate(uuid), public.report_debate(uuid, text, uuid, text, text),
  public.resolve_debate_report(uuid, text), public.penalise_from_report(uuid, text), public.debate_reports_for_others()
to authenticated;
