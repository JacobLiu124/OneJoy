begin;
select plan(66);

select tests.create_user(n || '@test.local', n) from unnest(array['own','ted','una','cap','vic','out']) n;
update public.app_switches set is_on = true where name = 'debates';
create function tests.debate(s text) returns uuid language sql security definer set search_path = public as
  $$ select id from public.debates where statement = s $$;
-- The turn a page would be showing.
create function tests.turn(s text) returns int language sql security definer set search_path = public as
  $$ select turn_no from public.debates where statement = s $$;
create function tests.put(s text, aff text[], neg text[], phase text, turn int, due interval) returns void
language plpgsql security definer set search_path = public as $$
declare did uuid;
begin
  insert into public.debates (owner_id, owner_side, statement, team_size, starts_at, turn_hours, phase, turn_no, deadline)
  values (tests.uid(aff[1]), 'affirmative', s, 4, now() - interval '1 hour', 12, phase, turn, now() + due) returning id into did;
  insert into public.debate_members (debate_id, user_id, side, role)
  select did, tests.uid(u), 'affirmative', case when i = 1 then 'captain' else 'member' end from unnest(aff) with ordinality x(u, i);
  insert into public.debate_members (debate_id, user_id, side, role)
  select did, tests.uid(u), 'negative', case when i = 1 then 'captain' else 'member' end from unnest(neg) with ordinality x(u, i);
end $$;
create function tests.ver(s text, sd text default 'affirmative') returns int language sql security definer set search_path = public as
  $$ select version from public.debate_drafts where debate_id = tests.debate(s) and side = sd order by turn_no desc limit 1 $$;
-- Saves and sends as a one-person side.
create function tests.say(s text, who text, txt text) returns void language plpgsql as $$
declare v int; begin
  perform tests.act_as(tests.uid(who));
  v := public.save_draft(tests.debate(s), tests.turn(s), txt, 0);
  perform public.send_point(tests.debate(s), tests.turn(s), v);
  perform set_config('role', 'postgres', true);
end $$;
grant execute on all functions in schema tests to authenticated;

-- ---------- the shared draft ----------
select tests.put('Team.', '{own,ted,una}', '{cap,vic}', 'running', 1, '10 hours');
select tests.act_as(tests.uid('ted'));
select is(public.save_draft(tests.debate('Team.'), tests.turn('Team.'), 'First thoughts.', 0), 1, 'a teammate can start the draft');
select results_eq($$ select body, version, locked_by from public.my_draft $$,
  $$ values ('First thoughts.', 1, tests.uid('ted')) $$, 'and sees it, locked to them');
reset role;
select tests.act_as(tests.uid('own'));
select is((select body from public.my_draft), 'First thoughts.', 'their team sees the saved version');
select throws_ok($$ select public.save_draft(tests.debate('Team.'), tests.turn('Team.'), 'Mine instead.', 1) $$, 'draft_locked', 'one person at a time');
reset role;
select tests.act_as(tests.uid('cap'));
select is((select count(*)::int from public.my_draft), 0, 'the other side sees nothing');
select throws_ok($$ select public.save_draft(tests.debate('Team.'), tests.turn('Team.'), 'Hello', 0) $$, 'not_your_turn', 'nor can they write yet');
reset role;
select tests.act_as(tests.uid('out'));
select is((select count(*)::int from public.my_draft), 0, 'an outsider sees nothing');
select throws_ok($$ select public.save_draft(tests.debate('Team.'), tests.turn('Team.'), 'Hello', 0) $$, 'forbidden', 'nor can they write');
reset role;

update public.debate_drafts set locked_until = now() - interval '1 second';
select tests.act_as(tests.uid('own'));
select throws_ok($$ select public.save_draft(tests.debate('Team.'), tests.turn('Team.'), 'Stale.', 0) $$, 'draft_changed', 'an old version cannot overwrite a new one');
select is(public.save_draft(tests.debate('Team.'), tests.turn('Team.'), 'Better thoughts, by own.', 1), 2, 'after five quiet minutes a teammate can take over');
select is((select body from public.my_draft_versions), 'First thoughts.', 'the last writer''s copy is kept');
select is(public.save_draft(tests.debate('Team.'), tests.turn('Team.'), 'x', 2), 3, 'a wiped draft saves');
select is((select count(*)::int from public.my_draft_versions where body = 'Better thoughts, by own.'), 1, 'but the old text is kept too');
select is(public.save_draft(tests.debate('Team.'), tests.turn('Team.'), 'A fine point.', 3), 4, 'restoring is just saving');
select is(public.save_draft(tests.debate('Team.'), tests.turn('Team.'), 'A fine point.', 4), 4, 'saving the same text changes nothing');

-- ---------- approval ----------
select throws_ok($$ select public.send_point(tests.debate('Team.'), tests.turn('Team.'), 4) $$, 'needs_approval', 'it cannot go out without a second person');
select lives_ok($$ select public.mark_draft_ready(tests.debate('Team.'), tests.turn('Team.'), 4) $$, 'the writer marks it ready');
select throws_ok($$ select public.send_point(tests.debate('Team.'), tests.turn('Team.'), 4) $$, 'needs_approval', 'the writer cannot approve their own');
reset role;
select tests.act_as(tests.uid('ted'));
select is((select ready_by from public.my_draft), tests.uid('own'), 'the team sees it is ready');
select throws_ok($$ select public.send_point(tests.debate('Team.'), tests.turn('Team.'), 3) $$, 'draft_changed', 'approving an old version is refused');
select is(public.save_draft(tests.debate('Team.'), tests.turn('Team.'), 'A finer point.', 4), 5, 'a teammate edits it instead');
select is((select ready_by from public.my_draft), null, 'any edit clears Ready');
reset role;
select tests.act_as(tests.uid('una'));
select throws_ok($$ select public.mark_draft_ready(tests.debate('Team.'), tests.turn('Team.'), 5) $$, 'forbidden', 'only the last writer marks it ready');
select throws_ok($$ select public.send_point(tests.debate('Team.'), tests.turn('Team.'), 5) $$, 'needs_approval', 'it needs approval again');
reset role;
select tests.act_as(tests.uid('ted'));
select public.mark_draft_ready(tests.debate('Team.'), tests.turn('Team.'), 5);
reset role;
select tests.act_as(tests.uid('una'));
select lives_ok($$ select public.send_point(tests.debate('Team.'), tests.turn('Team.'), 5) $$, 'a teammate''s approval sends it');
select throws_ok($$ select public.send_point(tests.debate('Team.'), tests.turn('Team.'), 5) $$, 'not_your_turn', 'it cannot be sent twice');
reset role;
select results_eq($$ select phase, turn_no, deadline from public.debates where statement = 'Team.' $$,
  $$ values ('running', 2, now() + interval '12 hours') $$, 'the other side gets a fresh turn');
select is((select count(*)::int from public.debate_drafts) + (select count(*)::int from public.debate_draft_versions), 0,
  'the draft and its copies go once it is sent');
select tests.act_as(tests.uid('out'));
select results_eq($$ select side, turn_no, round, body, author_name::text, approved_name::text from public.debate_points_view $$,
  $$ values ('affirmative', 1, 1, 'A finer point.', 'ted', 'una') $$, 'readers see who wrote and who approved it');
reset role;
select is((select array_agg(user_id order by user_id) from public.inbox_items where kind = 'new_point'),
  (select array_agg(tests.uid(u) order by tests.uid(u)) from unnest(array['own','ted','cap','vic']) u), 'both teams hear, except the sender');

-- ---------- three hours to go ----------
select tests.act_as(tests.uid('cap'));
select public.save_draft(tests.debate('Team.'), tests.turn('Team.'), 'Our answer.', 0);
reset role;
update public.debates set deadline = now() + interval '3 hours 1 minute' where statement = 'Team.';
select tests.act_as(tests.uid('cap'));
select throws_ok($$ select public.send_point(tests.debate('Team.'), tests.turn('Team.'), 1) $$, 'needs_approval', 'over three hours left: the captain still needs approval');
reset role;
update public.debates set deadline = now() + interval '3 hours' where statement = 'Team.';
update public.debate_drafts set updated_by = tests.uid('vic'), locked_by = null;
select tests.act_as(tests.uid('vic'));
select throws_ok($$ select public.send_point(tests.debate('Team.'), tests.turn('Team.'), 1) $$, 'needs_approval', 'a member can never send alone');
reset role;
select tests.act_as(tests.uid('cap'));
select lives_ok($$ select public.send_point(tests.debate('Team.'), tests.turn('Team.'), 1) $$, 'with three hours left the captain can');
reset role;

-- ---------- limits ----------
select tests.put('Solo.', '{own}', '{cap}', 'running', 1, '10 hours');
select tests.act_as(tests.uid('own'));
select throws_ok($$ select public.send_point(tests.debate('Solo.'), tests.turn('Solo.'), 0) $$, 'draft_empty', 'nothing written, nothing sent');
select public.save_draft(tests.debate('Solo.'), tests.turn('Solo.'), '   ', 0);
select throws_ok($$ select public.send_point(tests.debate('Solo.'), tests.turn('Solo.'), 1) $$, 'draft_empty', 'spaces do not count');
select public.save_draft(tests.debate('Solo.'), tests.turn('Solo.'), repeat('word ', 501), 1);
select throws_ok($$ select public.send_point(tests.debate('Solo.'), tests.turn('Solo.'), 2) $$, 'too_many_words', '501 words is too many');
select throws_ok($$ select public.save_draft(tests.debate('Solo.'), tests.turn('Solo.'), repeat('a', 10001), 2) $$, 'too_many_characters', 'a draft has a ceiling');
select public.save_draft(tests.debate('Solo.'), tests.turn('Solo.'), repeat('word ', 500), 2);
select lives_ok($$ select public.send_point(tests.debate('Solo.'), tests.turn('Solo.'), 3) $$, '500 words sends, with no approval on a side of one');
reset role;
select is((select approved_by from public.debate_points where debate_id = tests.debate('Solo.')), null, 'nobody approved it');
select is((select author_id from public.debate_points where debate_id = tests.debate('Solo.')), tests.uid('own'), 'own wrote it');

update public.debates set deadline = now() - interval '1 second' where statement = 'Solo.';
select tests.act_as(tests.uid('cap'));
select throws_ok($$ select public.save_draft(tests.debate('Solo.'), tests.turn('Solo.'), 'Too late', 0) $$, 'turn_over', 'no writing after the deadline');
select throws_ok($$ select public.send_point(tests.debate('Solo.'), tests.turn('Solo.'), 0) $$, 'turn_over', 'no sending either');
reset role;
update public.debates set deadline = now() + interval '1 hour' where statement = 'Solo.';

-- ---------- to the end ----------
select tests.say('Solo.', 'cap', 'Two.');
select tests.say('Solo.', 'own', 'Three.');
select tests.say('Solo.', 'cap', 'Four.');
select tests.say('Solo.', 'own', 'Five.');
select tests.say('Solo.', 'cap', 'Six.');
select results_eq($$ select phase, turn_no, deadline from public.debates where statement = 'Solo.' $$,
  $$ values ('closing', 7, now() + interval '12 hours') $$, 'after six points come closing statements, with a full clock');
select tests.say('Solo.', 'cap', 'Thank you, own.');
select is((select phase from public.debates where statement = 'Solo.'), 'closing', 'one closing statement does not end it');
select tests.act_as(tests.uid('cap'));
select is((select count(*)::int from public.debate_points_view where turn_no = 7), 1, 'your own side sees what it sent');
select throws_ok($$ select public.save_draft(tests.debate('Solo.'), tests.turn('Solo.'), 'More', 0) $$, 'not_your_turn', 'and cannot send another');
reset role;
select tests.act_as(tests.uid('own'));
select is((select count(*)::int from public.debate_points_view where turn_no = 7), 0, 'the other side does not see it yet');
reset role;
select tests.act_as(tests.uid('out'));
select is((select count(*)::int from public.debate_points_view where turn_no = 7), 0, 'nor do readers');
reset role;
select tests.say('Solo.', 'own', 'Thank you, cap.');
select results_eq($$ select phase, outcome from public.debates where statement = 'Solo.' $$,
  $$ values ('closed', 'completed') $$, 'the second one closes the debate');
select tests.act_as(tests.uid('out'));
select is((select count(*)::int from public.debate_points_view where turn_no = 7), 2, 'and both appear');
reset role;
select tests.act_as(tests.uid('own'));
select throws_ok($$ select public.save_draft(tests.debate('Solo.'), tests.turn('Solo.'), 'One more', 0) $$, 'turn_over', 'a closed debate takes nothing more');
reset role;

select tests.put('Half closed.', '{own}', '{cap}', 'closing', 7, '1 hour');
select tests.say('Half closed.', 'own', 'Only me.');
update public.debates set deadline = now() - interval '1 second' where statement = 'Half closed.';
select public.debates_tick();
select tests.act_as(tests.uid('out'));
select results_eq($$ select side, body from public.debate_points_view where debate_id = tests.debate('Half closed.') $$,
  $$ values ('affirmative', 'Only me.') $$, 'if time runs out, the one that was sent still shows');
reset role;

-- ---------- people who go ----------
select tests.put('Leaver.', '{own,ted}', '{cap}', 'running', 1, '10 hours');
select tests.act_as(tests.uid('ted'));
select public.save_draft(tests.debate('Leaver.'), tests.turn('Leaver.'), 'Written by ted.', 0);
select public.leave_debate(tests.debate('Leaver.'));
select is((select count(*)::int from public.my_draft), 0, 'someone who left no longer sees the draft');
select throws_ok($$ select public.save_draft(tests.debate('Leaver.'), tests.turn('Leaver.'), 'Still me', 1) $$, 'forbidden', 'or writes in it');
reset role;
select tests.act_as(tests.uid('own'));
select is((select locked_by from public.my_draft), null, 'their lock goes with them');
select is(public.save_draft(tests.debate('Leaver.'), tests.turn('Leaver.'), 'Written by ted and own.', 1), 2, 'so the team can carry on at once');
select lives_ok($$ select public.release_draft(tests.debate('Leaver.')) $$, 'a lock can be let go');
select is((select locked_by from public.my_draft), null, 'and is gone');
select lives_ok($$ select public.send_point(tests.debate('Leaver.'), tests.turn('Leaver.'), 2) $$, 'the only one left sends alone');
select public.delete_my_account();
reset role;
select tests.act_as(tests.uid('out'));
select results_eq($$ select body, author_name::text, author_username from public.debate_points_view where debate_id = tests.debate('Leaver.') $$,
  $$ values ('Written by ted and own.', 'Former user', null::text) $$, 'points outlive the account');
reset role;

-- ---------- a page left open on an earlier turn ----------
select tests.put('Stale.', '{una}', '{vic}', 'closing', 7, '5 hours');
select tests.act_as(tests.uid('vic'));
select throws_ok($$ select public.save_draft(tests.debate('Stale.'), 6, 'Round three text', 0) $$, 'turn_over', 'round 3 text cannot become the closing statement');
select is(public.save_draft(tests.debate('Stale.'), 7, 'Thank you.', 0), 1, 'the page for this turn can save');
select throws_ok($$ select public.send_point(tests.debate('Stale.'), 6, 1) $$, 'turn_over', 'nor be sent as it');
select throws_ok($$ select public.mark_draft_ready(tests.debate('Stale.'), 6, 1) $$, 'turn_over', 'nor be marked ready');
-- Bringing an older version back always keeps what it replaces.
select is(public.save_draft(tests.debate('Stale.'), 7, 'Thank you all.', 1), 2, 'more writing, seconds later');
select public.save_draft(tests.debate('Stale.'), 7, 'Thank you. And well argued.', 2);
select public.save_draft(tests.debate('Stale.'), 7, 'Thank you.', 3, true);
select is((select count(*)::int from public.my_draft_versions where body = 'Thank you. And well argued.'), 1, 'the replaced text is kept');
reset role;

select * from finish();
rollback;
