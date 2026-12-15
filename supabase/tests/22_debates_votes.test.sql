begin;
select plan(47);

select tests.create_user(n || '@test.local', n) from unnest(array['own','ted','cap','vic','bob','ann','rea']) n;
update public.app_switches set is_on = true where name = 'debates';
create function tests.vote(s text) returns uuid language sql security definer set search_path = public as
  $$ select id from public.debate_votes where debate_id = tests.did(s) order by (status = 'open') desc, decided_at desc limit 1 $$;
create function tests.verdict(s text) returns text language sql security definer set search_path = public as
  $$ select status from public.debate_votes where id = tests.vote(s) $$;
create function tests.start(s text, who text, about text, why text default 'Trolling') returns text language plpgsql as $$
declare r text; begin
  perform tests.act_as(tests.uid(who));
  r := public.start_removal_vote(tests.did(s), tests.uid(about), why);
  perform set_config('role', 'postgres', true);
  return r;
end $$;
create function tests.ballot(s text, who text, yes boolean) returns text language plpgsql as $$
declare r text; begin
  perform tests.act_as(tests.uid(who));
  r := public.cast_ballot(tests.vote(s), yes);
  perform set_config('role', 'postgres', true);
  return r;
end $$;
grant execute on all functions in schema tests to authenticated;

-- ---------- who can start one ----------
select tests.mk('V3.', '{own,ted,bob}', '{cap}');
select tests.act_as(tests.uid('ted'));
select throws_ok($$ select public.start_removal_vote(tests.did('V3.'), tests.uid('bob'), 'x') $$, 'forbidden', 'a member cannot start one');
select throws_ok($$ select public.start_removal_vote(tests.did('V3.'), tests.uid('own'), 'x') $$, 'forbidden', 'and nobody votes out a captain');
reset role;
select tests.act_as(tests.uid('own'));
select throws_ok($$ select public.start_removal_vote(tests.did('V3.'), tests.uid('cap'), 'x') $$, 'forbidden', 'not about the other side');
select throws_ok($$ select public.start_removal_vote(tests.did('V3.'), tests.uid('own'), 'x') $$, 'forbidden', 'or yourself');
select throws_ok($$ select public.start_removal_vote(tests.did('V3.'), tests.uid('bob'), '  ') $$, 'reason_required', 'it needs a reason');
select throws_ok($$ select public.start_removal_vote(tests.did('V3.'), tests.uid('bob'), repeat('x', 301)) $$, 'reason_too_long', 'a short one');
reset role;

-- ---------- a team of three ----------
select is(tests.start('V3.', 'own', 'bob', 'Wiped the draft'), 'open', 'three people: the captain alone is not enough');
select tests.act_as(tests.uid('own'));
select throws_ok($$ select public.start_removal_vote(tests.did('V3.'), tests.uid('ted'), 'x') $$, 'vote_open', 'one vote at a time');
select throws_ok($$ select public.cast_ballot(tests.vote('V3.'), true) $$, 'already_voted', 'starting it was their yes');
reset role;
select tests.act_as(tests.uid('bob'));
select is((select count(*)::int from public.debate_open_votes), 0, 'the person it is about sees nothing');
select throws_ok($$ select public.cast_ballot(tests.vote('V3.'), false) $$, 'forbidden', 'and has no vote');
reset role;
select tests.act_as(tests.uid('cap'));
select is((select count(*)::int from public.debate_open_votes), 0, 'nor does the other side');
select throws_ok($$ select public.cast_ballot(tests.vote('V3.'), true) $$, 'forbidden', 'who cannot vote either');
reset role;
select tests.act_as(tests.uid('bob'));
select public.save_draft(tests.did('V3.'), 1, 'Nonsense', 0);
reset role;
select tests.act_as(tests.uid('ted'));
select results_eq($$ select target_name, started_name, reason, voters, yes_count, my_ballot from public.debate_open_votes $$,
  $$ values ('bob', 'own', 'Wiped the draft', 2, 1, null::boolean) $$, 'a teammate sees who, why and the count');
reset role;
select is(tests.ballot('V3.', 'ted', true), 'passed', 'the other teammate agrees');
select is(public.my_side_in(tests.did('V3.'), tests.uid('bob')), null, 'bob is out');
select is((select data ->> 'reason' from public.inbox_items where kind = 'removed' and user_id = tests.uid('bob')), 'Wiped the draft', 'and is told why');
select tests.act_as(tests.uid('bob'));
select is((select count(*)::int from public.my_draft), 0, 'the draft is gone for them');
select throws_ok($$ select public.save_draft(tests.did('V3.'), 1, 'More', 1) $$, 'forbidden', 'and they cannot write');
select is((select count(*)::int from public.debate_list where statement = 'V3.'), 1, 'they can read it');
reset role;
select tests.act_as(tests.uid('ted'));
select lives_ok($$ select public.save_draft(tests.did('V3.'), 1, 'Better', 1) $$, 'their lock on the draft is gone');
reset role;

-- ---------- failing, and asking again ----------
select tests.mk('F3.', '{own,ted,bob}', '{cap}');
select tests.start('F3.', 'own', 'bob');
select is(tests.ballot('F3.', 'ted', false), 'failed', 'one no is enough to stop it in a team of three');
select is(public.my_side_in(tests.did('F3.'), tests.uid('bob')), 'affirmative', 'bob stays');
select throws_ok($$ select tests.start('F3.', 'own', 'bob') $$, 'vote_failed', 'not again this turn');
reset role;
update public.debates set turn_no = 2 where statement = 'F3.';
select is(tests.start('F3.', 'own', 'bob'), 'open', 'but next turn, yes');
select tests.act_as(tests.uid('ted'));
select throws_ok($$ select public.end_removal_vote(tests.vote('F3.')) $$, 'vote_over', 'a teammate cannot take it back');
reset role;
select tests.act_as(tests.uid('own'));
select lives_ok($$ select public.end_removal_vote(tests.vote('F3.')) $$, 'the captain can');
reset role;

-- ---------- teams of two and four ----------
delete from public.debates;
select tests.mk('V2.', '{own,bob}', '{cap}', 'upcoming', 1, true, true);
select is(tests.start('V2.', 'own', 'bob'), 'passed', 'on a team of two the captain decides');
select tests.act_as(tests.uid('bob'));
select is((select count(*)::int from public.debate_list where statement = 'V2.'), 1, 'removed before the start, they can still read a hidden debate');
reset role;
select tests.act_as(tests.uid('own'));
select throws_ok($$ select public.invite_to_debate(tests.did('V2.'), 't_bob', 'affirmative', false) $$, 'cannot_invite', 'and cannot be asked back');
reset role;
select tests.mk('V4.', '{own,ted,ann,bob}', '{cap}', 'upcoming');
select tests.start('V4.', 'own', 'bob');
select is(tests.ballot('V4.', 'ted', true), 'passed', 'a team of four needs two');
select tests.act_as(tests.uid('bob'));
select throws_ok($$ select public.request_to_join(tests.did('V4.'), 'negative', 'Let me in') $$, 'already_in', 'nor ask to come back on the other side');
reset role;
delete from public.debates;
select tests.mk('V4.', '{own,ted,ann,bob}', '{cap}');
select tests.start('V4.', 'own', 'bob');
select is(tests.ballot('V4.', 'ted', false), 'open', 'one no of three is not enough');
select is(tests.ballot('V4.', 'ann', false), 'failed', 'two are');

-- ---------- people leaving while it is open ----------
delete from public.debates;
select tests.mk('L3.', '{own,ted,bob}', '{cap}');
select tests.start('L3.', 'own', 'bob');
select public.drop_member(tests.did('L3.'), tests.uid('ted'));
select is(tests.verdict('L3.'), 'passed', 'the only other voter left, so the captain decides');
select is(public.my_side_in(tests.did('L3.'), tests.uid('bob')), null, 'and bob is out');
select tests.mk('L4.', '{own,ted,ann,bob}', '{cap}');
select tests.start('L4.', 'own', 'bob');
select tests.ballot('L4.', 'ted', false);
select public.drop_member(tests.did('L4.'), tests.uid('ann'));
select is(tests.verdict('L4.'), 'failed', 'one yes and one no left: it cannot pass');
select tests.mk('LC.', '{own,bob,ted}', '{cap}');
select tests.start('LC.', 'own', 'bob');
select public.drop_member(tests.did('LC.'), tests.uid('own'));
select is(public.debate_captain(tests.did('LC.'), 'affirmative'), tests.uid('bob'), 'the captain left, and bob is captain now');
select is(tests.verdict('LC.'), 'ended', 'so the vote ends');
select tests.mk('LT.', '{own,bob,ted}', '{cap}');
select tests.start('LT.', 'own', 'bob');
select public.drop_member(tests.did('LT.'), tests.uid('bob'));
select is(tests.verdict('LT.'), 'ended', 'it ends if the person goes by themselves');
delete from public.debates;
select tests.mk('LD.', '{own,ted,bob}', '{cap}');
select tests.start('LD.', 'own', 'bob');
select lives_ok($$ delete from auth.users where id = tests.uid('ted') $$, 'a voter can delete their account');
select is(tests.verdict('LD.'), 'passed', 'which counts as leaving');
select tests.mk('LX.', '{own,ann,bob}', '{cap}');
select tests.start('LX.', 'own', 'bob');
select lives_ok($$ delete from auth.users where id = tests.uid('bob') $$, 'so can the person it is about');
select lives_ok($$ delete from public.debates $$, 'and a debate with votes can be deleted');
select is((select count(*)::int from public.debate_votes), 0, 'votes and all');

-- ---------- after the debate ----------
select tests.create_user('late' || n || '@test.local', 'late' || n) from generate_series(1, 4) n;
select tests.mk('Late.', '{late1,late2,late3}', '{late4}');
select tests.act_as(tests.uid('late1'));
select public.start_removal_vote(tests.did('Late.'), tests.uid('late2'), 'Wiped the draft');
reset role;
update public.debates set phase = 'closed', deadline = null, outcome = 'completed', closed_at = now() where statement = 'Late.';
delete from auth.users where id = tests.uid('late3');
select is((select status from public.debate_votes where debate_id = tests.did('Late.')), 'ended', 'a vote cannot pass once the debate is over');
select is((select count(*)::int from public.inbox_items where kind = 'removed' and debate_id = tests.did('Late.')), 0, 'so nobody is told they were removed');

select * from finish();
rollback;
