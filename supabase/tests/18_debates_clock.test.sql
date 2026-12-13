begin;
select plan(24);

select tests.create_user(n || '@test.local', n) from unnest(array['own','cap','ted','una','vic','wes']) n;
update public.app_switches set is_on = true where name = 'debates';
create function tests.debate(s text) returns uuid language sql security definer set search_path = public as
  $$ select id from public.debates where statement = s $$;
-- A debate straight into the tables: {affirmative people}, {negative people}; the first of each captains.
create function tests.put(s text, aff text[], neg text[], phase text, turn int, due interval, starts interval default '-1 hour',
                          neg_captain boolean default true)
returns void language plpgsql security definer set search_path = public as $$
declare did uuid;
begin
  insert into public.debates (owner_id, owner_side, statement, team_size, starts_at, turn_hours, phase, turn_no, deadline)
  values (tests.uid(aff[1]), 'affirmative', s, 4, now() + starts, 12, phase, turn, now() + due) returning id into did;
  insert into public.debate_members (debate_id, user_id, side, role)
  select did, tests.uid(u), 'affirmative', case when i = 1 then 'captain' else 'member' end from unnest(aff) with ordinality x(u, i);
  insert into public.debate_members (debate_id, user_id, side, role)
  select did, tests.uid(u), 'negative', case when i = 1 and neg_captain then 'captain' else 'member' end
  from unnest(neg) with ordinality x(u, i);
end $$;

select tests.put('Starts.', '{own}', '{cap}', 'upcoming', null, null, '-1 minute');
select tests.put('Late timer.', '{own}', '{cap}', 'upcoming', null, null, '-2 days');
select tests.put('Nobody came.', '{own}', '{}', 'upcoming', null, null, '-1 minute');
select tests.put('No captain.', '{own}', '{ted,una,vic}', 'upcoming', null, null, '-1 minute', false);
select tests.put('Not yet.', '{own}', '{cap}', 'upcoming', null, null, '1 minute');
select tests.put('Turn 1 late.', '{own}', '{cap}', 'running', 1, '-1 second');
select tests.put('Turn 2 late.', '{own}', '{cap}', 'running', 2, '-1 second');
select tests.put('Turn 5 on time.', '{own}', '{cap}', 'running', 5, '1 minute');
select tests.put('Closing late.', '{own}', '{cap}', 'closing', 7, '-1 second');
insert into public.debate_requests (debate_id, user_id, side, kind, as_captain)
  values (tests.debate('Nobody came.'), tests.uid('wes'), 'negative', 'call_out', true),
         (tests.debate('No captain.'), tests.uid('wes'), 'negative', 'call_out', true);

select is(has_function_privilege('authenticated', 'public.debates_tick()', 'execute'), false, 'people cannot run the timer');
select is(has_function_privilege('service_role', 'public.debates_tick()', 'execute'), true, 'the service role can');
select public.debates_tick();

select results_eq($$ select phase, turn_no, deadline from public.debates where statement = 'Starts.' $$,
  $$ values ('running', 1, now() + interval '12 hours') $$, 'it starts with the affirmative and a full turn');
select is((select deadline from public.debates where statement = 'Late timer.'), now() + interval '12 hours',
  'a late timer never shortens the first turn');
select results_eq($$ select phase, outcome from public.debates where statement = 'Nobody came.' $$,
  $$ values ('closed', 'no_opponent') $$, 'an empty side closes it');
select is((select count(*)::int from public.debate_requests where status = 'pending'), 0, 'open requests are withdrawn at the start');
select is((select count(*)::int from public.debate_members where debate_id = tests.debate('No captain.') and side = 'negative'
  and role = 'captain'), 1, 'a side without a captain gets one from its members');
select is((select count(*)::int from public.inbox_items where kind = 'became_captain' and debate_id = tests.debate('No captain.')), 1,
  'and they are told');
select results_eq($$ select phase, outcome from public.debates where statement = 'Turn 1 late.' $$,
  $$ values ('closed', 'negative_won') $$, 'the affirmative missing a turn loses');
select results_eq($$ select phase, outcome from public.debates where statement = 'Turn 2 late.' $$,
  $$ values ('closed', 'affirmative_won') $$, 'the negative missing a turn loses');
select results_eq($$ select phase, outcome from public.debates where statement = 'Closing late.' $$,
  $$ values ('closed', 'completed') $$, 'a missing closing statement never loses it');
select results_eq($$ select phase, turn_no, deadline from public.debates where statement = 'Turn 5 on time.' $$,
  $$ values ('running', 5, now() + interval '1 minute') $$, 'a turn with time left is left alone');
select is((select phase from public.debates where statement = 'Not yet.'), 'upcoming', 'so is one that has not started');
select is((select count(*)::int from public.inbox_items where kind = 'debate_started' and debate_id = tests.debate('Starts.')), 2,
  'everyone in it is told it started');
select is((select count(*)::int from public.inbox_items where kind = 'result' and debate_id = tests.debate('Turn 2 late.')), 2,
  'and how it ended');

select public.debates_tick();
select is((select count(*)::int from public.inbox_items where debate_id = tests.debate('Starts.')), 2, 'running it twice changes nothing');
select is((select count(*)::int from cron.job where jobname in ('debates-tick', 'debates-cleanup') and active), 2, 'both jobs are scheduled');
select is((select schedule from cron.job where jobname = 'debates-tick'), '* * * * *', 'the timer runs every minute');

-- One bad debate can't stop the rest.
select tests.put('Breaks.', '{own}', '{cap}', 'running', 1, '-2 seconds');
select tests.put('Still runs.', '{own}', '{cap}', 'running', 1, '-1 second');
create function tests.boom() returns trigger language plpgsql as $$ begin
  if new.statement = 'Breaks.' then raise exception 'boom'; end if; return new; end $$;
create trigger boom before update on public.debates for each row execute function tests.boom();
select lives_ok($$ select public.debates_tick() $$, 'one failure does not stop the timer');
select is((select phase from public.debates where statement = 'Still runs.'), 'closed', 'the others still move on');
select is((select phase from public.debates where statement = 'Breaks.'), 'running', 'the broken one is untouched');

-- Helpers for which side and round a turn is.
select is((select array_agg(public.turn_side(n) order by n) from generate_series(1, 7) n),
  array['affirmative','negative','affirmative','negative','affirmative','negative',null], 'turns alternate');
select is((select array_agg(public.turn_round(n) order by n) from generate_series(1, 7) n), array[1,1,2,2,3,3,null], 'two turns a round');
select is((select turn_no from public.debates where statement = 'Closing late.'), 7, 'a closed debate remembers where it ended');

select * from finish();
rollback;
