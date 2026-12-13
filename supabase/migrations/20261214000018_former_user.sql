-- Posts and comments outlive the account that wrote them: the name changes to "Former user".
-- Until now deleting an account deleted them too.

alter table public.posts
  alter column author_id drop not null,
  add column former_author_id uuid,
  drop constraint posts_author_id_fkey,
  add constraint posts_author_id_fkey foreign key (author_id) references public.profiles (id) on delete set null;
alter table public.comments
  alter column author_id drop not null,
  add column former_author_id uuid,
  drop constraint comments_author_id_fkey,
  add constraint comments_author_id_fkey foreign key (author_id) references public.profiles (id) on delete set null;

-- Blocks outlive the account too. former_author_id is a random id made when the account goes: it ties
-- that person's posts together so a block still hides them, without saying whose they were.
create table public.former_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  former_author_id uuid not null,
  primary key (blocker_id, former_author_id)
);
alter table public.former_blocks enable row level security;
revoke all on public.former_blocks from anon, authenticated;

-- On the profile rather than in delete_my_account(), so deleting someone from the Supabase dashboard
-- does the same.
create function public.keep_former_author() returns trigger
language plpgsql security definer set search_path = public as $$
declare former uuid := gen_random_uuid();
begin
  update public.posts set former_author_id = former where author_id = old.id;
  update public.comments set former_author_id = former where author_id = old.id;
  insert into public.former_blocks (blocker_id, former_author_id)
  select blocker_id, former from public.blocks where blocked_id = old.id;
  return old;
end $$;
revoke execute on function public.keep_former_author() from public, anon, authenticated;

create trigger keep_former_author before delete on public.profiles
  for each row execute function public.keep_former_author();

create or replace view public.feed_posts as
select
  p.id, p.kind, p.group_id, g.name as group_name, g.slug as group_slug,
  p.author_id, a.username as author_username, coalesce(a.display_name, 'Former user') as author_display_name,
  p.reading_date, p.reference,
  case when p.removed_at is null or mod.can then p.title end as title,
  case when p.removed_at is null or mod.can then p.body end as body,
  p.created_at, p.edited_at, (p.removed_at is not null) as removed,
  (select count(*) from public.reactions r where r.post_id = p.id) as reaction_count,
  exists (select 1 from public.reactions r where r.post_id = p.id and r.user_id = auth.uid()) as reacted_by_me,
  (select count(*) from public.comments c where c.post_id = p.id and c.removed_at is null) as comment_count,
  mod.can as can_moderate
from public.posts p
left join public.profiles a on a.id = p.author_id
left join public.groups g on g.id = p.group_id
cross join lateral (
  select case when p.group_id is null then public.am_site_admin()
              else public.i_can_moderate_group(p.group_id) end as can
) mod
where auth.uid() is not null
  and (p.group_id is null or public.i_can_read_group(p.group_id))
  and not exists (select 1 from public.blocks b
                  where b.blocker_id = auth.uid() and b.blocked_id = p.author_id)
  and not exists (select 1 from public.former_blocks fb
                  where fb.blocker_id = auth.uid() and fb.former_author_id = p.former_author_id);

create or replace view public.feed_comments as
select
  c.id, c.post_id, c.author_id, a.username as author_username,
  coalesce(a.display_name, 'Former user') as author_display_name,
  case when c.removed_at is null or mod.can then c.body end as body,
  c.created_at, c.edited_at, (c.removed_at is not null) as removed,
  mod.can as can_moderate
from public.comments c
join public.posts p on p.id = c.post_id
left join public.profiles a on a.id = c.author_id
cross join lateral (
  select case when p.group_id is null then public.am_site_admin()
              else public.i_can_moderate_group(p.group_id) end as can
) mod
where auth.uid() is not null
  and (p.group_id is null or public.i_can_read_group(p.group_id))
  and not exists (select 1 from public.blocks b
                  where b.blocker_id = auth.uid() and b.blocked_id = c.author_id)
  and not exists (select 1 from public.former_blocks fb
                  where fb.blocker_id = auth.uid() and fb.former_author_id = c.former_author_id);

-- Replacing a view keeps its grants; repeated so they're never in doubt (see 20261208000017).
revoke all on public.feed_posts, public.feed_comments from authenticated, anon;
grant select on public.feed_posts, public.feed_comments to authenticated;

create or replace function public.report_content(
  post_id uuid, comment_id uuid, reason text, note text) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_write();
  p public.posts;
  c public.comments;
  target uuid;
begin
  if report_content.comment_id is not null then
    select * into c from public.comments where id = report_content.comment_id;
    if not found or c.removed_at is not null then raise exception 'forbidden'; end if;
    select * into p from public.posts where id = c.post_id;
  else
    select * into p from public.posts where id = report_content.post_id;
  end if;
  if p.id is null or p.removed_at is not null or not public.can_read_post(p.id, uid) then
    raise exception 'forbidden';
  end if;

  -- A comment's own author, even when that's a former user: never fall through to the post's author.
  target := case when c.id is not null then c.author_id else p.author_id end;
  insert into public.reports (is_global, group_id, post_id, comment_id, reporter_id, reporter_username,
                              target_user_id, target_username, content_snapshot, reason, note)
  values (p.group_id is null, p.group_id, p.id, c.id, uid, public.username_of(uid),
          target, coalesce(public.username_of(target), 'Former user'),
          left(coalesce(c.body, concat_ws(E'\n', p.title, p.body)), 2000),
          report_content.reason, nullif(trim(report_content.note), ''));
end $$;
revoke execute on function public.report_content(uuid, uuid, text, text) from public, anon;
grant execute on function public.report_content(uuid, uuid, text, text) to authenticated;
