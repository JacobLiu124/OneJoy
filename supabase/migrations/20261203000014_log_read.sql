-- Log Read (#43): there's no longer one chapter for everyone.
-- 1. Today's check-in remembers what you read (optional, set after logging).
-- 2. Posts always say what was read: the scheduled-chapter fallback goes.
-- 3. One Global thread post per person per day. Recorded in global_shares, because delete_post removes
--    the post itself and deleting must not free the slot.
-- 4. The reading schedule is dropped. It's the only scheduling object; create_reading_post (replaced
--    above it) was its only reader. Plain drop, no cascade: anything else depending on it fails loudly.

-- ---------- what you read today ----------
alter table public.check_ins
  add column reading text check (char_length(reading) <= 60);

create or replace function public.set_todays_reading(reading text) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_write();
  r text := nullif(trim(set_todays_reading.reading), '');
begin
  if r is not null and char_length(r) > 60 then raise exception 'reference_too_long'; end if;
  update public.check_ins set reading = r
  where user_id = uid and local_date = public.user_today(uid);
  if not found then raise exception 'not_checked_in'; end if;
end $$;

-- ---------- one Global thread post a day ----------
create table public.global_shares (
  user_id uuid not null references public.profiles (id) on delete cascade,
  reading_date date not null,
  primary key (user_id, reading_date)
);
alter table public.global_shares enable row level security;
revoke all on public.global_shares from anon, authenticated;
grant select on public.global_shares to authenticated;
create policy "see your own global shares" on public.global_shares
  for select to authenticated using (user_id = auth.uid());

-- Days already shared before this migration count too.
insert into public.global_shares (user_id, reading_date)
select distinct author_id, reading_date from public.posts
where group_id is null and kind = 'reading' and reading_date is not null
on conflict do nothing;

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

revoke execute on function public.set_todays_reading(text) from public, anon;
grant execute on function public.set_todays_reading(text) to authenticated;
revoke execute on function public.create_reading_post(uuid[], boolean, text, text, text, text) from public, anon;
grant execute on function public.create_reading_post(uuid[], boolean, text, text, text, text) to authenticated;

-- ---------- scheduling ----------
drop table public.reading_schedule;
