-- Debates: readers' comments, and the Inbox.

create table public.debate_comments (
  id uuid primary key default gen_random_uuid(),
  debate_id uuid not null references public.debates (id) on delete cascade,
  -- The affirmative point that opened the round. If that point is ever taken down, its comments go with it.
  point_id uuid not null references public.debate_points (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  former_author_id uuid, -- as on posts: lets a block outlive the account
  body text check (char_length(body) between 1 and 1500),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (point_id, author_id)
);
create index debate_comments_debate on public.debate_comments (debate_id, created_at);
create index debate_comments_author on public.debate_comments (author_id);
alter table public.debate_comments enable row level security;
revoke all on public.debate_comments from anon, authenticated;

-- `round` is the one the reader was looking at.
create function public.add_debate_comment(debate_id uuid, round int, body text) returns void
language plpgsql security definer set search_path = public as $$
#variable_conflict use_variable
declare
  uid uuid := public.assert_can_debate();
  d public.debates := public.lock_debate(debate_id, uid);
  opened_by uuid;
  opened_turn int;
begin
  -- Anyone who is or was on a team has had their say.
  if d.is_hidden or exists (select 1 from public.debate_members m where m.debate_id = d.id and m.user_id = uid) then
    raise exception 'forbidden';
  end if;
  if d.phase in ('running', 'closing') then
    select p.id, p.turn_no into opened_by, opened_turn from public.debate_points p
    where p.debate_id = d.id and p.side = 'affirmative' and p.turn_no < 7 and p.removed_at is null
    order by p.turn_no desc limit 1;
  end if;
  if opened_by is null then raise exception 'comments_closed'; end if;
  if round is distinct from public.turn_round(opened_turn) then raise exception 'round_over'; end if;
  body := trim(coalesce(body, ''));
  if public.word_count(body) = 0 then raise exception 'comment_required'; end if;
  perform public.assert_words(body, 150, 1500);
  if exists (select 1 from public.debate_comments c where c.point_id = opened_by and c.author_id = uid) then
    raise exception 'one_comment';
  end if;
  insert into public.debate_comments (debate_id, point_id, author_id, body) values (d.id, opened_by, uid, body);
end $$;

-- The text goes; the row stays, so the round's one comment stays used.
create function public.delete_debate_comment(id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_can_write();
begin
  update public.debate_comments c set body = null, deleted_at = now()
  where c.id = delete_debate_comment.id and c.author_id = uid and c.deleted_at is null;
  if not found then raise exception 'forbidden'; end if;
end $$;

create view public.debate_comments_view as
select c.id, c.debate_id, public.turn_round(p.turn_no) as round, c.body, (c.deleted_at is not null) as deleted,
       c.author_id, coalesce(a.display_name, 'Former user') as author_name, a.username as author_username, c.created_at
from public.debate_comments c
join public.debate_points p on p.id = c.point_id
left join public.profiles a on a.id = c.author_id
where p.removed_at is null and public.i_can_read_debate(c.debate_id)
  and (c.deleted_at is null or c.author_id = auth.uid())
  and not exists (select 1 from public.blocks b where b.blocker_id = auth.uid() and b.blocked_id = c.author_id)
  and not exists (select 1 from public.former_blocks fb
                  where fb.blocker_id = auth.uid() and fb.former_author_id = c.former_author_id);

-- As in 20261215000021, and debate comments keep their blocks too.
create or replace function public.keep_former_author() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  former uuid := gen_random_uuid();
  did uuid;
begin
  update public.posts set former_author_id = former where author_id = old.id;
  update public.comments set former_author_id = former where author_id = old.id;
  update public.debate_comments set former_author_id = former where author_id = old.id;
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

-- ---------- the Inbox ----------
-- What needs you, worked out from how the debates stand right now, so it can't go stale.
create view public.my_tasks as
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
where r.kind = 'join' and r.i_answer_for_side and d.phase = 'upcoming' and d.starts_at > now();

create view public.my_updates as
select i.id, i.kind, i.debate_id, d.statement, i.data, null::text as message, i.created_at, i.read_at
from public.inbox_items i
left join public.debates d on d.id = i.debate_id
where i.user_id = auth.uid() and public.i_can_use_debates()
union all
select n.id, 'notice', null, null, '{}'::jsonb, n.message, n.created_at, n.acknowledged_at
from public.notices n
where n.user_id = auth.uid() and n.kind = 'info' and public.i_can_use_debates();

-- `seen` is when the page was drawn, so anything that arrived since stays new.
create function public.mark_updates_read(seen timestamptz default now()) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_can_write();
begin
  update public.inbox_items set read_at = now() where user_id = uid and read_at is null and created_at <= seen;
  update public.notices set acknowledged_at = now()
  where user_id = uid and kind = 'info' and acknowledged_at is null and created_at <= seen;
end $$;

create or replace function public.debates_cleanup() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from cron.job_run_details where end_time < now() - interval '7 days';
  delete from public.debate_drafts f using public.debates d where d.id = f.debate_id and d.phase in ('closed', 'cancelled');
  delete from public.debate_draft_versions v using public.debates d
  where d.id = v.debate_id and d.phase in ('closed', 'cancelled');
  delete from public.inbox_items where read_at < now() - interval '30 days';
end $$;

revoke all on public.debate_comments_view, public.my_tasks, public.my_updates from anon, authenticated;
grant select on public.debate_comments_view, public.my_tasks, public.my_updates to authenticated;
revoke execute on function
  public.add_debate_comment(uuid, int, text), public.delete_debate_comment(uuid), public.mark_updates_read(timestamptz)
from public, anon, authenticated;
grant execute on function
  public.add_debate_comment(uuid, int, text), public.delete_debate_comment(uuid), public.mark_updates_read(timestamptz)
to authenticated;
