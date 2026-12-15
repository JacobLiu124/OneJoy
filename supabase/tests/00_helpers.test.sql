-- Test helpers. Test usernames get a 't_' prefix so they never clash with real data. Lives in the `tests` schema of the LOCAL database only;
-- `supabase test db` runs files in name order, so this file runs first.
begin;
select plan(1);

create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

create or replace function tests.create_user(p_email text, p_username text, p_tz text default 'UTC')
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := gen_random_uuid();
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
    raw_user_meta_data, raw_app_meta_data, created_at, updated_at, email_confirmed_at)
  values (uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    p_email, crypt('password123', gen_salt('bf')),
    jsonb_build_object('username', 't_' || p_username, 'display_name', p_username, 'timezone', p_tz),
    '{}'::jsonb, now(), now(), now());
  return uid;
end $$;

create or replace function tests.act_as(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

create or replace function tests.act_as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
end $$;

create or replace function tests.uid(p_username text) returns uuid
language sql security definer set search_path = public as $$
  select id from auth.users where raw_user_meta_data->>'username' = 't_' || p_username
$$;

-- ---------- debates ----------
create or replace function tests.did(s text) returns uuid
language sql security definer set search_path = public as $$
  select id from public.debates where statement = s
$$;

create or replace function tests.pid(s text, turn int, on_side text default null) returns uuid
language sql security definer set search_path = public as $$
  select id from public.debate_points
  where debate_id = tests.did(s) and turn_no = turn and (on_side is null or side = on_side)
  order by (removed_at is null) desc limit 1
$$;

-- A debate at any stage. The first name on each side is its captain, and the others joined in that order.
create or replace function tests.mk(
  s text, aff text[], neg text[], phase text default 'running', turn int default 1, priv boolean default false,
  hid boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare did uuid;
begin
  insert into public.debates (owner_id, owner_side, statement, team_size, starts_at, turn_hours, phase, turn_no, deadline,
                              is_private, is_hidden, outcome, closed_at)
  values (tests.uid(aff[1]), 'affirmative', s, 4,
          now() + case when phase = 'upcoming' then interval '2 days' else '-1 hour' end, 12, phase,
          case when phase <> 'upcoming' then turn end,
          case when phase in ('running', 'closing') then now() + interval '10 hours' end, priv or hid, hid,
          case when phase = 'closed' then 'completed' end, case when phase = 'closed' then now() end)
  returning id into did;
  insert into public.debate_members (debate_id, user_id, side, role, joined_at)
  select did, tests.uid(u), side, case when i = 1 then 'captain' else 'member' end, now() + i * interval '1 second'
  from (select u, i, 'affirmative' as side from unnest(aff) with ordinality a(u, i)
        union all select u, i, 'negative' from unnest(neg) with ordinality n(u, i)) who;
end $$;

-- A point already sent, by that side's captain.
create or replace function tests.sent(s text, turn int, txt text, on_side text default null) returns uuid
language sql security definer set search_path = public as $$
  insert into public.debate_points (debate_id, side, turn_no, body, author_id)
  select d.id, w.side, turn, txt, public.debate_captain(d.id, w.side)
  from public.debates d,
       (select coalesce(on_side, case when turn % 2 = 1 then 'affirmative' else 'negative' end) as side) w
  where d.statement = s
  returning id
$$;

grant execute on all functions in schema tests to anon, authenticated;

select pass('helpers installed');
select * from finish();
commit;
