-- Scripture quotes (#2): people quote passages inside their reflection with @ (saved as `@JHN.3.16`),
-- checked against YouVersion by the app. The typed scripture columns go.
--
-- Release order: old code calls the old create_reading_post / edit_post signatures, so push this
-- straight after the app change is merged.

drop view public.feed_posts;
drop function public.create_reading_post(uuid[], boolean, text, text, text, text);
drop function public.edit_post(uuid, text, text, text, text);

alter table public.posts drop constraint reading_shape;
-- Nothing is deleted: a post that only had typed scripture keeps it as its text, so every reading post
-- has a reflection and the rule below holds for all rows (moderating or updating old posts still works).
update public.posts
set body = left(concat_ws(E'\n', nullif(trim(verse_text), ''), nullif(trim(verse_ref), '')), 1000)
where kind = 'reading' and nullif(trim(body), '') is null;
alter table public.posts drop column verse_ref, drop column verse_text;
alter table public.posts add constraint reading_shape check (kind <> 'reading' or
  (reading_date is not null and reference is not null and title is null
   and nullif(trim(body), '') is not null));

create view public.feed_posts as
select
  p.id, p.kind, p.group_id, g.name as group_name, g.slug as group_slug,
  p.author_id, a.username as author_username, a.display_name as author_display_name,
  p.reading_date, p.reference,
  case when p.removed_at is null or mod.can then p.title end as title,
  case when p.removed_at is null or mod.can then p.body end as body,
  p.created_at, p.edited_at, (p.removed_at is not null) as removed,
  (select count(*) from public.reactions r where r.post_id = p.id) as reaction_count,
  exists (select 1 from public.reactions r where r.post_id = p.id and r.user_id = auth.uid()) as reacted_by_me,
  (select count(*) from public.comments c where c.post_id = p.id and c.removed_at is null) as comment_count,
  mod.can as can_moderate
from public.posts p
join public.profiles a on a.id = p.author_id
left join public.groups g on g.id = p.group_id
cross join lateral (
  select case when p.group_id is null then public.am_site_admin()
              else public.i_can_moderate_group(p.group_id) end as can
) mod
where auth.uid() is not null
  and (p.group_id is null or public.i_can_read_group(p.group_id))
  and not exists (select 1 from public.blocks b
                  where b.blocker_id = auth.uid() and b.blocked_id = p.author_id);

revoke all on public.feed_posts from anon;
grant select on public.feed_posts to authenticated;

create function public.create_reading_post(
  group_ids uuid[], to_global boolean, body text, read_ref text default null)
returns setof public.posts
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_write();
  today date := public.user_today(uid);
  ref text := nullif(trim(read_ref), '');
  gid uuid;
  p public.posts;
begin
  if ref is not null and char_length(ref) > 60 then raise exception 'reference_too_long'; end if;
  if ref is null then raise exception 'no_reference'; end if;
  if not exists (select 1 from public.check_ins where user_id = uid and local_date = today) then
    raise exception 'not_checked_in';
  end if;
  if coalesce(array_length(group_ids, 1), 0) = 0 and not coalesce(to_global, false) then
    raise exception 'no_destination';
  end if;

  -- validate every destination before writing any
  foreach gid in array coalesce(group_ids, '{}') loop
    perform public.assert_can_participate(gid, uid, 'post');
  end loop;
  if to_global then
    perform public.assert_can_participate(null, uid, 'post');
    insert into public.global_shares (user_id, reading_date) values (uid, today) on conflict do nothing;
    if not found then raise exception 'global_once_a_day'; end if;
  end if;

  foreach gid in array coalesce(group_ids, '{}') loop
    insert into public.posts (kind, author_id, group_id, reading_date, reference, body)
    values ('reading', uid, gid, today, ref, nullif(trim(body), ''))
    returning * into p;
    return next p;
  end loop;
  if to_global then
    insert into public.posts (kind, author_id, group_id, reading_date, reference, body)
    values ('reading', uid, null, today, ref, nullif(trim(body), ''))
    returning * into p;
    return next p;
  end if;
end $$;

create function public.edit_post(id uuid, title text, body text)
returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_can_write(); p public.posts;
begin
  select * into p from public.posts where posts.id = edit_post.id and author_id = uid and removed_at is null;
  if not found then raise exception 'forbidden'; end if;
  perform public.assert_can_participate(p.group_id, uid, 'edit');
  update public.posts set
    title = case when p.kind = 'general' then nullif(trim(edit_post.title), '') end,
    body = nullif(trim(edit_post.body), ''),
    edited_at = now()
  where posts.id = p.id;
end $$;

create or replace function public.report_content(
  post_id uuid, comment_id uuid, reason text, note text) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_write();
  p public.posts;
  c public.comments;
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

  insert into public.reports (is_global, group_id, post_id, comment_id, reporter_id, reporter_username,
                              target_user_id, target_username, content_snapshot, reason, note)
  values (p.group_id is null, p.group_id, p.id, c.id, uid, public.username_of(uid),
          coalesce(c.author_id, p.author_id), public.username_of(coalesce(c.author_id, p.author_id)),
          left(coalesce(c.body, concat_ws(E'\n', p.title, p.body)), 2000),
          report_content.reason, nullif(trim(report_content.note), ''));
end $$;

revoke execute on function public.create_reading_post(uuid[], boolean, text, text) from public, anon;
grant execute on function public.create_reading_post(uuid[], boolean, text, text) to authenticated;
revoke execute on function public.edit_post(uuid, text, text) from public, anon;
grant execute on function public.edit_post(uuid, text, text) to authenticated;
revoke execute on function public.report_content(uuid, uuid, text, text) from public, anon;
grant execute on function public.report_content(uuid, uuid, text, text) to authenticated;
