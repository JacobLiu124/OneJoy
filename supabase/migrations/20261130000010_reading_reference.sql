-- "I read today" counts anything you read, so a reflection can say what was read.
-- `read_ref` (optional) replaces today's scheduled chapter as the post's reference; blank means the
-- chapter. On a day with no chapter scheduled, a reference is now enough to post.
-- The old five-argument version is dropped so calls aren't ambiguous; existing five-argument calls
-- still work through the default.

drop function if exists public.create_reading_post(uuid[], boolean, text, text, text);

create or replace function public.create_reading_post(
  group_ids uuid[], to_global boolean, body text, verse_ref text, verse_text text,
  read_ref text default null)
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
  if ref is null then
    select label into ref from public.reading_schedule where day = today;
  end if;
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
  if to_global then perform public.assert_can_participate(null, uid, 'post'); end if;

  foreach gid in array coalesce(group_ids, '{}') loop
    insert into public.posts (kind, author_id, group_id, reading_date, reference, body, verse_ref, verse_text)
    values ('reading', uid, gid, today, ref, nullif(trim(body), ''), nullif(trim(verse_ref), ''), nullif(trim(verse_text), ''))
    returning * into p;
    return next p;
  end loop;
  if to_global then
    insert into public.posts (kind, author_id, group_id, reading_date, reference, body, verse_ref, verse_text)
    values ('reading', uid, null, today, ref, nullif(trim(body), ''), nullif(trim(verse_ref), ''), nullif(trim(verse_text), ''))
    returning * into p;
    return next p;
  end if;
end $$;

revoke execute on function public.create_reading_post(uuid[], boolean, text, text, text, text) from public, anon;
grant execute on function public.create_reading_post(uuid[], boolean, text, text, text, text) to authenticated;
