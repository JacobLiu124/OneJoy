-- Profile and shelf (#41)
--   * a short bio
--   * username changes through change_username(), once every 30 days (old names are free at once)
--   * the shelf: chapters people mark as read by hand, against the 66 books
--   * denominations through set_denomination(); "Other Protestant" can name a listed denomination,
--     or ask for a new one, which site admins approve or reject

-- ---------- bio ----------
alter table public.profiles
  add column bio text check (bio is null or char_length(bio) <= 150),
  add column username_changed_at timestamptz,
  add column denomination_detail text check (denomination_detail is null or char_length(denomination_detail) between 2 and 80);

-- Users edit name, bio and timezone directly; username and denomination go through RPCs below.
revoke update on public.profiles from authenticated;
grant update (display_name, bio, timezone) on public.profiles to authenticated;

-- ---------- username ----------
create or replace function public.change_username(new_name text) returns text
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_write();
  n text := lower(trim(new_name));
  p public.profiles;
begin
  select * into p from public.profiles where id = uid;
  if n = p.username then return n; end if;
  if n is null or n !~ '^[a-z0-9_]{3,24}$' then raise exception 'invalid_username'; end if;
  if p.username_changed_at > now() - interval '30 days' then raise exception 'username_cooldown'; end if;
  if exists (select 1 from public.profiles where username = n) then raise exception 'username_taken'; end if;
  update public.profiles set username = n, username_changed_at = now() where id = uid;
  return n;
exception when unique_violation then
  raise exception 'username_taken';
end $$;

-- ---------- the books ----------
create table public.bible_books (
  position int primary key,
  name text not null unique,
  chapters int not null check (chapters > 0),
  testament text not null check (testament in ('old', 'new')),
  section text not null
);
alter table public.bible_books enable row level security;
create policy "books readable by signed-in users" on public.bible_books for select to authenticated using (true);
revoke insert, update, delete on public.bible_books from anon, authenticated;

insert into public.bible_books (position, name, chapters, testament, section) values
  (1, 'Genesis', 50, 'old', 'Law'),
  (2, 'Exodus', 40, 'old', 'Law'),
  (3, 'Leviticus', 27, 'old', 'Law'),
  (4, 'Numbers', 36, 'old', 'Law'),
  (5, 'Deuteronomy', 34, 'old', 'Law'),
  (6, 'Joshua', 24, 'old', 'History'),
  (7, 'Judges', 21, 'old', 'History'),
  (8, 'Ruth', 4, 'old', 'History'),
  (9, '1 Samuel', 31, 'old', 'History'),
  (10, '2 Samuel', 24, 'old', 'History'),
  (11, '1 Kings', 22, 'old', 'History'),
  (12, '2 Kings', 25, 'old', 'History'),
  (13, '1 Chronicles', 29, 'old', 'History'),
  (14, '2 Chronicles', 36, 'old', 'History'),
  (15, 'Ezra', 10, 'old', 'History'),
  (16, 'Nehemiah', 13, 'old', 'History'),
  (17, 'Esther', 10, 'old', 'History'),
  (18, 'Job', 42, 'old', 'Poetry'),
  (19, 'Psalms', 150, 'old', 'Poetry'),
  (20, 'Proverbs', 31, 'old', 'Poetry'),
  (21, 'Ecclesiastes', 12, 'old', 'Poetry'),
  (22, 'Song of Solomon', 8, 'old', 'Poetry'),
  (23, 'Isaiah', 66, 'old', 'Major Prophets'),
  (24, 'Jeremiah', 52, 'old', 'Major Prophets'),
  (25, 'Lamentations', 5, 'old', 'Major Prophets'),
  (26, 'Ezekiel', 48, 'old', 'Major Prophets'),
  (27, 'Daniel', 12, 'old', 'Major Prophets'),
  (28, 'Hosea', 14, 'old', 'Minor Prophets'),
  (29, 'Joel', 3, 'old', 'Minor Prophets'),
  (30, 'Amos', 9, 'old', 'Minor Prophets'),
  (31, 'Obadiah', 1, 'old', 'Minor Prophets'),
  (32, 'Jonah', 4, 'old', 'Minor Prophets'),
  (33, 'Micah', 7, 'old', 'Minor Prophets'),
  (34, 'Nahum', 3, 'old', 'Minor Prophets'),
  (35, 'Habakkuk', 3, 'old', 'Minor Prophets'),
  (36, 'Zephaniah', 3, 'old', 'Minor Prophets'),
  (37, 'Haggai', 2, 'old', 'Minor Prophets'),
  (38, 'Zechariah', 14, 'old', 'Minor Prophets'),
  (39, 'Malachi', 4, 'old', 'Minor Prophets'),
  (40, 'Matthew', 28, 'new', 'Gospels'),
  (41, 'Mark', 16, 'new', 'Gospels'),
  (42, 'Luke', 24, 'new', 'Gospels'),
  (43, 'John', 21, 'new', 'Gospels'),
  (44, 'Acts', 28, 'new', 'Church History'),
  (45, 'Romans', 16, 'new', 'Paul''s Epistles'),
  (46, '1 Corinthians', 16, 'new', 'Paul''s Epistles'),
  (47, '2 Corinthians', 13, 'new', 'Paul''s Epistles'),
  (48, 'Galatians', 6, 'new', 'Paul''s Epistles'),
  (49, 'Ephesians', 6, 'new', 'Paul''s Epistles'),
  (50, 'Philippians', 4, 'new', 'Paul''s Epistles'),
  (51, 'Colossians', 4, 'new', 'Paul''s Epistles'),
  (52, '1 Thessalonians', 5, 'new', 'Paul''s Epistles'),
  (53, '2 Thessalonians', 3, 'new', 'Paul''s Epistles'),
  (54, '1 Timothy', 6, 'new', 'Paul''s Epistles'),
  (55, '2 Timothy', 4, 'new', 'Paul''s Epistles'),
  (56, 'Titus', 3, 'new', 'Paul''s Epistles'),
  (57, 'Philemon', 1, 'new', 'Paul''s Epistles'),
  (58, 'Hebrews', 13, 'new', 'General Epistles'),
  (59, 'James', 5, 'new', 'General Epistles'),
  (60, '1 Peter', 5, 'new', 'General Epistles'),
  (61, '2 Peter', 3, 'new', 'General Epistles'),
  (62, '1 John', 5, 'new', 'General Epistles'),
  (63, '2 John', 1, 'new', 'General Epistles'),
  (64, '3 John', 1, 'new', 'General Epistles'),
  (65, 'Jude', 1, 'new', 'General Epistles'),
  (66, 'Revelation', 22, 'new', 'Prophecy')
;

-- ---------- the shelf ----------
create table public.chapters_read (
  user_id uuid not null references public.profiles (id) on delete cascade,
  book text not null references public.bible_books (name),
  chapter int not null check (chapter >= 1),
  read_at timestamptz not null default now(),
  primary key (user_id, book, chapter)
);
create index chapters_read_book_idx on public.chapters_read (book);
alter table public.chapters_read enable row level security;
create policy "own shelf" on public.chapters_read for select to authenticated
  using (user_id = (select auth.uid()));
revoke insert, update, delete on public.chapters_read from anon, authenticated;

create or replace function public.set_chapters_read(book text, chapters int[], is_read boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_write();
  total int;
begin
  select b.chapters into total from public.bible_books b where b.name = set_chapters_read.book;
  if total is null then raise exception 'unknown_book'; end if;
  if exists (select 1 from unnest(chapters) c where c is null or c < 1 or c > total) then
    raise exception 'invalid_chapter';
  end if;
  if is_read then
    insert into public.chapters_read (user_id, book, chapter)
    select uid, set_chapters_read.book, c from unnest(chapters) c
    on conflict do nothing;
  else
    delete from public.chapters_read r
    where r.user_id = uid and r.book = set_chapters_read.book and r.chapter = any (chapters);
  end if;
end $$;

-- ---------- denominations ----------
create table public.protestant_denominations (
  name text primary key check (char_length(name) between 2 and 80),
  created_at timestamptz not null default now()
);
alter table public.protestant_denominations enable row level security;
create policy "denominations readable by signed-in users" on public.protestant_denominations
  for select to authenticated using (true);
revoke insert, update, delete on public.protestant_denominations from anon, authenticated;

insert into public.protestant_denominations (name) values
  ('Presbyterian Church (U.S.A.)'),
  ('Presbyterian Church in America (PCA)'),
  ('Orthodox Presbyterian Church (OPC)'),
  ('Evangelical Presbyterian Church (EPC)'),
  ('Reformed Presbyterian Church of North America (RPCNA)'),
  ('Associate Reformed Presbyterian Church (ARP)'),
  ('Christian Reformed Church (CRC)'),
  ('Reformed Church in America (RCA)'),
  ('United Reformed Churches in North America (URCNA)'),
  ('Free Church of Scotland'),
  ('Presbyterian Church of Australia'),
  ('Lutheran Church–Missouri Synod (LCMS)'),
  ('Wisconsin Evangelical Lutheran Synod (WELS)'),
  ('Evangelical Lutheran Church in America (ELCA)'),
  ('Anglican Church in North America (ACNA)'),
  ('Sydney Anglican'),
  ('Southern Baptist Convention (SBC)'),
  ('Reformed Baptist'),
  ('Free Will Baptist'),
  ('Evangelical Free Church of America (EFCA)'),
  ('Evangelical Covenant Church'),
  ('Church of the Nazarene'),
  ('The Wesleyan Church'),
  ('Free Methodist Church'),
  ('Christian and Missionary Alliance (C&MA)'),
  ('Assemblies of God'),
  ('Foursquare Church'),
  ('Vineyard Churches'),
  ('Calvary Chapel'),
  ('Mennonite Church USA'),
  ('Brethren in Christ'),
  ('Plymouth Brethren'),
  ('Churches of Christ'),
  ('Christian Church (Disciples of Christ)'),
  ('Moravian Church'),
  ('The Salvation Army');

create table public.denomination_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz
);
-- One open request per person.
create unique index denomination_requests_one_pending on public.denomination_requests (user_id) where status = 'pending';
create index denomination_requests_reviewed_by_idx on public.denomination_requests (reviewed_by);
alter table public.denomination_requests enable row level security;
create policy "own or admin requests" on public.denomination_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.am_site_admin()));
revoke insert, update, delete on public.denomination_requests from anon, authenticated;

-- Notices can now be informational too (review requests and outcomes), not only warnings.
alter table public.notices drop constraint notices_kind_check;
alter table public.notices add constraint notices_kind_check check (kind in ('warning', 'info'));

-- Sets the denomination. Returns 'saved', or 'pending' when an unlisted name was sent for review.
create or replace function public.set_denomination(denom text, detail text) returns text
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_write();
  d text := nullif(trim(detail), '');
  listed text;
  uname text;
begin
  denom := nullif(trim(denom), ''); -- '' means "Prefer not to say"
  if denom is not null and denom not in (
    'anglican', 'baptist', 'lutheran', 'methodist', 'presbyterian_reformed',
    'pentecostal_charismatic', 'non_denominational', 'other_protestant') then
    raise exception 'invalid_denomination';
  end if;
  -- Any earlier open request is replaced by this choice.
  delete from public.denomination_requests where user_id = uid and status = 'pending';

  if denom is distinct from 'other_protestant' or d is null then
    update public.profiles set denomination = denom, denomination_detail = null where id = uid;
    return 'saved';
  end if;
  if char_length(d) > 80 then raise exception 'denomination_too_long'; end if;
  if char_length(d) < 2 then raise exception 'invalid_denomination'; end if;

  select name into listed from public.protestant_denominations where lower(name) = lower(d);
  if listed is not null then
    update public.profiles set denomination = denom, denomination_detail = listed where id = uid;
    return 'saved';
  end if;

  update public.profiles set denomination = denom, denomination_detail = null where id = uid;
  insert into public.denomination_requests (user_id, name) values (uid, d);
  select username into uname from public.profiles where id = uid;
  insert into public.notices (user_id, kind, message)
  select id, 'info', format('New denomination for review: "%s" from @%s. Approve or reject it on the Moderation page.', d, uname)
  from public.profiles where is_site_admin;
  return 'pending';
end $$;

create or replace function public.review_denomination(request_id uuid, approve boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_can_write();
  r public.denomination_requests;
begin
  if not public.is_site_admin(uid) then raise exception 'forbidden'; end if;
  select * into r from public.denomination_requests where id = request_id and status = 'pending' for update;
  if not found then raise exception 'request_not_found'; end if;

  update public.denomination_requests
  set status = case when approve then 'approved' else 'rejected' end, reviewed_by = uid, reviewed_at = now()
  where id = r.id;

  if approve then
    insert into public.protestant_denominations (name) values (r.name) on conflict do nothing;
    update public.profiles set denomination_detail = r.name
    where id = r.user_id and denomination = 'other_protestant';
    insert into public.notices (user_id, kind, message)
    values (r.user_id, 'info', format('"%s" was approved and now shows on your profile.', r.name));
  else
    insert into public.notices (user_id, kind, message)
    values (r.user_id, 'info', format('"%s" wasn''t added to the denomination list. You can pick another in Edit Profile.', r.name));
  end if;
end $$;

grant execute on function public.change_username(text) to authenticated;
grant execute on function public.set_chapters_read(text, int[], boolean) to authenticated;
grant execute on function public.set_denomination(text, text) to authenticated;
grant execute on function public.review_denomination(uuid, boolean) to authenticated;
