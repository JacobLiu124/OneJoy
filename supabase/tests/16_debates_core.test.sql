begin;
select plan(42);

select tests.create_user('ann@test.local', 'ann');
select tests.create_user('bob@test.local', 'bob');
select tests.create_user('tes@test.local', 'tes');
select tests.create_user('dem@test.local', 'dem');
select tests.create_user('ban@test.local', 'ban');
select tests.create_user('mut@test.local', 'mut');
update public.profiles set is_demo = true where id = tests.uid('dem');
insert into public.global_restrictions (user_id, banned) values (tests.uid('ban'), true);
insert into public.global_restrictions (user_id, muted_until) values (tests.uid('mut'), now() + interval '1 day');

create function tests.debate(s text) returns uuid language sql security definer set search_path = public as
  $$ select id from public.debates where statement = s $$;
create function tests.make(s text, side text default 'affirmative', size int default 2,
                           starts timestamptz default now() + interval '2 days', turn int default 12,
                           priv boolean default false, hid boolean default false, bg text default '')
returns uuid language sql as $$ select public.create_debate(s, bg, side, size, starts, turn, priv, hid) $$;
grant execute on all functions in schema tests to authenticated;

-- ---------- the switch ----------
update public.app_switches set is_on = false where name = 'debates';
delete from public.debate_testers;
insert into public.debate_testers (user_id) values (tests.uid('tes'));

select tests.act_as(tests.uid('ann'));
select throws_ok($$ select tests.make('Too early.') $$, 'debates_off', 'switch off: nobody can start a debate');
select is(public.i_can_use_debates(), false, 'switch off: the app is told to hide debates');
reset role;
select tests.act_as(tests.uid('tes'));
select lives_ok($$ select tests.make('A debate made by a tester.') $$, 'a tester can, with the switch off');
select is(public.i_can_use_debates(), true, 'a tester sees debates');
select is((select count(*)::int from public.debate_list), 1, 'a tester sees their debate');
reset role;
select tests.act_as(tests.uid('ann'));
select is((select count(*)::int from public.debate_list), 0, 'switch off: the list is empty');
reset role;

update public.app_switches set is_on = true where name = 'debates';
select tests.act_as(tests.uid('ann'));
select is(public.i_can_use_debates(), true, 'switch on: everyone sees debates');
select is((select count(*)::int from public.debate_list), 0, 'but never the ones testers made');
select is((select count(*)::int from public.similar_debates('A debate made by a tester.')), 0,
  'and they are not suggested');
reset role;

-- ---------- who can start one ----------
select tests.act_as(tests.uid('dem'));
select throws_ok($$ select tests.make('Demo.') $$, 'demo_read_only', 'the demo account cannot');
reset role;
select tests.act_as(tests.uid('ban'));
select throws_ok($$ select tests.make('Banned.') $$, 'banned', 'a banned person cannot');
reset role;
select tests.act_as(tests.uid('mut'));
select throws_ok($$ select tests.make('Muted.') $$, 'P0001', 'muted', 'a muted person cannot');
reset role;

-- ---------- limits ----------
select tests.act_as(tests.uid('ann'));
select throws_ok($$ select tests.make('x', starts => now() + interval '23 hours') $$, 'invalid_start', '23 hours is too soon');
select throws_ok($$ select tests.make('x', starts => now() + interval '7 days 1 hour') $$, 'invalid_start', 'over 7 days is too late');
select throws_ok($$ select tests.make('x', starts => null) $$, 'invalid_start', 'a start is required');
select throws_ok($$ select tests.make('x', turn => 6) $$, 'invalid_turn', 'turns are 12 or 24 hours');
select throws_ok($$ select tests.make('x', size => 0) $$, 'invalid_team_size', 'at least one a side');
select throws_ok($$ select tests.make('x', size => 5) $$, 'invalid_team_size', 'at most four a side');
select throws_ok($$ select tests.make('x', side => 'maybe') $$, 'invalid_side', 'two sides only');
select throws_ok($$ select tests.make('x', hid => true) $$, 'hidden_needs_private', 'only private debates can be hidden');
select throws_ok($$ select tests.make(repeat('a', 151)) $$, 'statement_too_long', '151 characters is too long');
select throws_ok($$ select tests.make('   ') $$, 'statement_required', 'a statement is required');
select throws_ok($$ select tests.make('x', bg => repeat('word ', 151)) $$, 'too_many_words', '151 words of background is too many');

select is(public.word_count(E'  one\n two three '), 3, 'words are counted between spaces and new lines');
select is(public.word_count(E'one\u00a0two'), 2, 'a non-breaking space separates words');
select is(public.word_count('   '), 0, 'spaces are not words');

select lives_ok($$ select tests.make('Infants should be baptised.', starts => now() + interval '1 day',
  bg => repeat('word ', 150)) $$, 'one day ahead with 150 words is fine');
select lives_ok($$ select tests.make('Christians should keep a weekly Sabbath.', side => 'negative',
  starts => now() + interval '7 days') $$, 'seven days ahead is fine');
select results_eq($$ select my_side::text, my_role::text, affirmative_count::int, negative_count::int from public.debate_list
  where statement = 'Christians should keep a weekly Sabbath.' $$,
  $$ values ('negative', 'captain', 0, 1) $$, 'the owner captains their side');
select lives_ok($$ select tests.make('A hidden debate about baptised infants.', priv => true, hid => true) $$, 'a third is fine');
select throws_ok($$ select tests.make('One too many.') $$, 'too_many_debates', 'a fourth unfinished debate is too many');
select lives_ok($$ select public.cancel_debate(tests.debate('Christians should keep a weekly Sabbath.')) $$, 'the owner can cancel');
select is((select count(*)::int from public.debate_list where statement like 'Christians%'), 0, 'a cancelled debate is gone');
select lives_ok($$ select tests.make('Room for this now.') $$, 'cancelling makes room');
reset role;

-- ---------- what others see ----------
select tests.act_as(tests.uid('bob'));
select throws_ok($$ select public.cancel_debate(tests.debate('Room for this now.')) $$, 'forbidden', 'only the owner can cancel');
select is((select count(*)::int from public.debate_list where statement like 'A hidden%'), 0, 'a hidden debate is not listed');
select is((select count(*)::int from public.similar_debates('A hidden debate about baptised infants.') where statement like 'A hidden%'),
  0, 'or suggested');
select is((select statement from public.similar_debates('Should babies be baptised?') limit 1), 'Infants should be baptised.',
  'a similar debate is suggested');
reset role;
insert into public.debates (owner_side, statement, team_size, starts_at, turn_hours)
  select 'affirmative', 'Infants should be baptised, part ' || n, 1, now(), 12 from generate_series(1, 8) n;
select tests.act_as(tests.uid('bob'));
select is((select count(*)::int from public.similar_debates('Infants should be baptised')), 5, 'at most five are suggested');
reset role;

update public.debates set phase = 'running' where statement = 'Room for this now.';
select tests.act_as(tests.uid('ann'));
select throws_ok($$ select public.cancel_debate(tests.debate('Room for this now.')) $$, 'debate_started', 'not once it has started');
reset role;

-- ---------- tables stay private ----------
select is(
  (select coalesce(array_agg(c.relname::text order by 1), '{}') from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
     and (c.relname like 'debate%' or c.relname in ('app_switches', 'inbox_items'))
     and (not c.relrowsecurity or has_any_column_privilege('authenticated', c.oid, 'select,insert,update')
          or has_table_privilege('authenticated', c.oid, 'delete') or has_any_column_privilege('anon', c.oid, 'select'))),
  '{}'::text[], 'no debate table can be reached directly');
select is(
  (select coalesce(array_agg(c.relname::text order by 1), '{}') from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'v' and (c.relname like '%debate%' or c.relname like 'my\_%')
     and (has_table_privilege('authenticated', c.oid, 'insert,update,delete,truncate')
          or has_table_privilege('anon', c.oid, 'select'))),
  '{}'::text[], 'the debate views are read-only and need an account');

select * from finish();
rollback;
