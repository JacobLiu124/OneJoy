begin;
select plan(50);

select tests.create_user(n || '@test.local', n) from unnest(array['own','cap','ted','una','vic','wes','xan','yul','zed']) n;
update public.app_switches set is_on = true where name = 'debates';

create function tests.debate(s text) returns uuid language sql security definer set search_path = public as
  $$ select id from public.debates where statement = s $$;
create function tests.req(s text, who text) returns uuid language sql security definer set search_path = public as
  $$ select id from public.debate_requests where debate_id = tests.debate(s) and user_id = tests.uid(who)
     order by (status = 'pending') desc, created_at desc limit 1 $$;
-- Makes a debate owned by own (affirmative) and returns to the postgres role.
create function tests.start(s text, size int default 2, priv boolean default false, owner text default 'own') returns void
language plpgsql as $$ begin
  perform tests.act_as(tests.uid(owner));
  perform public.create_debate(s, '', 'affirmative', size, now() + interval '2 days', 12, priv, false);
  perform set_config('role', 'postgres', true);
end $$;
grant execute on all functions in schema tests to authenticated;

-- ---------- calling out ----------
select tests.start('D1.');
select tests.act_as(tests.uid('zed'));
select public.block_user(tests.uid('own'));
reset role;
select tests.act_as(tests.uid('own'));
select throws_ok($$ select public.invite_to_debate(tests.debate('D1.'), 't_zed', 'negative', true) $$, 'cannot_invite',
  'you cannot call out someone who blocked you');
select throws_ok($$ select public.invite_to_debate(tests.debate('D1.'), 't_nobody', 'negative', true) $$, 'cannot_invite',
  'and an unknown username looks the same');
select throws_ok($$ select public.invite_to_debate(tests.debate('D1.'), 't_own', 'negative', true) $$, 'cannot_invite',
  'you cannot invite yourself');
select lives_ok($$ select public.invite_to_debate(tests.debate('D1.'), '@T_Cap', 'negative', true) $$,
  'a username works with an @ and any case');
select throws_ok($$ select public.invite_to_debate(tests.debate('D1.'), 't_ted', 'negative', true) $$, 'captain_reserved',
  'one captain call-out at a time');
select throws_ok($$ select public.invite_to_debate(tests.debate('D1.'), 't_ted', 'affirmative', true) $$, 'forbidden',
  'the owner already captains their own side');
reset role;
select tests.act_as(tests.uid('una'));
select is((select count(*)::int from public.debate_open_requests where kind = 'call_out' and as_captain), 1,
  'everyone can see who has been called out');
select throws_ok($$ select public.answer_request(tests.req('D1.', 'cap'), true) $$, 'forbidden', 'but only they can answer');
select throws_ok($$ select public.invite_to_debate(tests.debate('D1.'), 't_ted', 'negative', false) $$, 'forbidden',
  'an outsider cannot invite');
reset role;
select tests.act_as(tests.uid('cap'));
select public.answer_request(tests.req('D1.', 'cap'), false);
reset role;
select is((select count(*)::int from public.debate_members where debate_id = tests.debate('D1.') and side = 'negative'), 0,
  'declining leaves the spot open');
select tests.act_as(tests.uid('own'));
select throws_ok($$ select public.invite_to_debate(tests.debate('D1.'), 't_cap', 'negative', true) $$, 'cannot_invite',
  'someone who declined is not asked again');
select public.invite_to_debate(tests.debate('D1.'), 't_ted', 'negative', true);
reset role;
select tests.act_as(tests.uid('ted'));
select public.answer_request(tests.req('D1.', 'ted'), true);
reset role;
select is((select role from public.debate_members where debate_id = tests.debate('D1.') and user_id = tests.uid('ted')), 'captain',
  'a called-out captain who accepts is the captain');

-- ---------- asking to join ----------
select tests.act_as(tests.uid('una'));
select throws_ok($$ select public.request_to_join(tests.debate('D1.'), 'negative', '  ') $$, 'reason_required', 'a reason is required');
select throws_ok($$ select public.request_to_join(tests.debate('D1.'), 'negative', repeat('a', 301)) $$, 'reason_too_long',
  'up to 300 characters');
select lives_ok($$ select public.request_to_join(tests.debate('D1.'), 'negative', 'I know this one well.') $$, 'una asks to join');
select throws_ok($$ select public.request_to_join(tests.debate('D1.'), 'affirmative', 'Or this side') $$, 'already_asked',
  'one request at a time');
reset role;
select tests.act_as(tests.uid('vic'));
select is((select count(*)::int from public.debate_open_requests where kind = 'join'), 0, 'others do not see join requests');
reset role;
select tests.act_as(tests.uid('own'));
select throws_ok($$ select public.answer_request(tests.req('D1.', 'una'), true) $$, 'forbidden',
  'a side with a captain picks its own members');
reset role;
select tests.act_as(tests.uid('ted'));
select is((select reason from public.debate_open_requests where kind = 'join'), 'I know this one well.', 'the captain sees why');
select public.answer_request(tests.req('D1.', 'una'), true);
reset role;
select is((select role from public.debate_members where debate_id = tests.debate('D1.') and user_id = tests.uid('una')), 'member',
  'joiners are members');
select tests.act_as(tests.uid('vic'));
select throws_ok($$ select public.request_to_join(tests.debate('D1.'), 'negative', 'Me too') $$, 'side_full', 'a full side is full');
select public.request_to_join(tests.debate('D1.'), 'affirmative', 'This side then');
reset role;
select tests.act_as(tests.uid('own'));
select public.answer_request(tests.req('D1.', 'vic'), false);
reset role;
select is((select declined_count from public.debates where statement = 'D1.'), 0, 'declining for your own side is not counted');

select tests.start('D2.');
select tests.act_as(tests.uid('vic'));
select public.request_to_join(tests.debate('D2.'), 'negative', 'Please');
reset role;
select tests.act_as(tests.uid('wes'));
select public.request_to_join(tests.debate('D2.'), 'negative', 'Please');
reset role;
select tests.act_as(tests.uid('own'));
select public.answer_request(tests.req('D2.', 'vic'), false);
select public.answer_request(tests.req('D2.', 'wes'), true);
reset role;
select is((select declined_count from public.debates where statement = 'D2.'), 1, 'declining for the other side is counted');
select is((select role from public.debate_members where debate_id = tests.debate('D2.') and user_id = tests.uid('wes')), 'member',
  'a joiner is a member even when the side has no captain');

-- ---------- the last seat and the reserved captain ----------
select tests.act_as(tests.uid('own'));
select public.invite_to_debate(tests.debate('D2.'), 't_cap', 'negative', true);
reset role;
select tests.act_as(tests.uid('xan'));
select public.request_to_join(tests.debate('D2.'), 'negative', 'Please');
reset role;
select tests.act_as(tests.uid('own'));
select throws_ok($$ select public.answer_request(tests.req('D2.', 'xan'), true) $$, 'would_drop_call_out',
  'the owner is warned before the last seat goes');
select lives_ok($$ select public.answer_request(tests.req('D2.', 'xan'), true, true) $$, 'and can go ahead');
reset role;
select is((select status from public.debate_requests where id = tests.req('D2.', 'cap')), 'withdrawn', 'the call-out is withdrawn');

-- ---------- blocks and limits ----------
select tests.act_as(tests.uid('own'));
select public.block_user(tests.uid('yul'));
reset role;
select tests.start('D3.', 3);
select tests.act_as(tests.uid('yul'));
select throws_ok($$ select public.request_to_join(tests.debate('D3.'), 'affirmative', 'Hi') $$, 'cannot_join',
  'someone you blocked cannot ask to join your side');
select public.request_to_join(tests.debate('D3.'), 'negative', 'Hi');
select lives_ok($$ select public.withdraw_request(tests.req('D3.', 'yul')) $$, 'you can take a request back');
reset role;
select tests.start('E1.', 2, false, 'una');
select tests.start('E2.', 2, false, 'una');
select tests.act_as(tests.uid('una'));
select throws_ok($$ select public.request_to_join(tests.debate('D3.'), 'negative', 'A fourth') $$, 'too_many_debates',
  'three unfinished debates is the limit');
reset role;
select tests.act_as(tests.uid('vic'));
select public.request_to_join(tests.debate('D3.'), 'negative', 'Please');
reset role;
select tests.start('F1.', 2, false, 'vic');
select tests.start('F2.', 2, false, 'vic');
select tests.start('F3.', 2, false, 'vic');
select tests.act_as(tests.uid('own'));
select throws_ok($$ select public.answer_request(tests.req('D3.', 'vic'), true) $$, 'they_have_too_many',
  'nor can someone be accepted into a fourth');
reset role;

-- ---------- private ----------
select tests.start('P1.', 2, true, 'wes');
select tests.act_as(tests.uid('yul'));
select throws_ok($$ select public.request_to_join(tests.debate('P1.'), 'negative', 'Hi') $$, 'invite_only', 'private means invited');
reset role;
select tests.act_as(tests.uid('wes'));
select public.invite_to_debate(tests.debate('P1.'), 't_yul', 'negative', false);
select public.invite_to_debate(tests.debate('P1.'), 't_cap', 'negative', false);
select throws_ok($$ select public.invite_to_debate(tests.debate('P1.'), 't_xan', 'negative', false) $$, 'side_full',
  'no more invites than open seats');
reset role;
select tests.act_as(tests.uid('yul'));
select public.answer_request(tests.req('P1.', 'yul'), true);
reset role;
select is((select side from public.debate_members where debate_id = tests.debate('P1.') and user_id = tests.uid('yul')), 'negative',
  'an invite needs no approval');

-- ---------- leaving ----------
select tests.act_as(tests.uid('yul'));
select public.leave_debate(tests.debate('P1.'));
reset role;
select is((select count(*)::int from public.debate_members where debate_id = tests.debate('P1.') and user_id = tests.uid('yul')), 0,
  'leaving before the start frees the seat');
select tests.act_as(tests.uid('wes'));
select public.leave_debate(tests.debate('P1.'));
reset role;
select is((select phase from public.debates where statement = 'P1.'), 'cancelled', 'the owner leaving before the start cancels it');

update public.debates set phase = 'running', turn_no = 1, starts_at = now() - interval '1 hour', deadline = now() + interval '9 hours'
  where statement in ('D1.', 'D2.');
select tests.act_as(tests.uid('yul'));
select throws_ok($$ select public.request_to_join(tests.debate('D1.'), 'affirmative', 'Late') $$, 'debate_started',
  'nobody joins once it has started');
reset role;
select tests.act_as(tests.uid('ted'));
select lives_ok($$ select public.leave_debate(tests.debate('D1.')) $$, 'a captain can leave a running debate');
select is((select i_left from public.debate_list where statement = 'D1.'), true, 'they can still read it');
select throws_ok($$ select public.leave_debate(tests.debate('D1.')) $$, 'forbidden', 'you cannot leave twice');
reset role;
select is((select role from public.debate_members where debate_id = tests.debate('D1.') and user_id = tests.uid('una')), 'captain',
  'the next longest-standing member takes over');
select tests.act_as(tests.uid('ted'));
select lives_ok($$ select public.create_debate('Ted ' || n, '', 'affirmative', 1, now() + interval '2 days', 12, false, false)
  from generate_series(1, 3) n $$, 'a debate you left no longer counts');
reset role;

update public.debate_members set joined_at = now() - interval '1 day' where debate_id = tests.debate('D2.') and user_id = tests.uid('xan');
update public.debate_members set role = 'captain' where debate_id = tests.debate('D2.') and user_id = tests.uid('wes');
select tests.act_as(tests.uid('wes'));
select public.delete_my_account();
reset role;
select is((select role from public.debate_members where debate_id = tests.debate('D2.') and user_id = tests.uid('xan')), 'captain',
  'deleting an account hands over the captaincy');
select is((select phase from public.debates where statement = 'D2.'), 'running', 'and the debate carries on');

select tests.act_as(tests.uid('xan'));
select public.leave_debate(tests.debate('D2.'));
reset role;
select is((select phase from public.debates where statement = 'D2.'), 'running', 'one empty side runs out its clock');
select tests.act_as(tests.uid('own'));
select public.leave_debate(tests.debate('D2.'));
reset role;
select results_eq($$ select phase, outcome from public.debates where statement = 'D2.' $$, $$ values ('closed', 'no_winner') $$,
  'both sides empty closes it with no winner');
select tests.act_as(tests.uid('una'));
select public.delete_my_account();
reset role;
select is((select phase from public.debates where statement = 'E1.'), 'cancelled',
  'deleting the owner''s account cancels what has not started');
select is((select count(*)::int from public.debate_requests where debate_id = tests.debate('D2.') and status = 'pending'), 0,
  'closing withdraws what was still pending');

-- ---------- the Inbox is told ----------
select is((select count(*)::int from public.inbox_items where kind = 'request_accepted' and user_id = tests.uid('xan')), 1,
  'being accepted is an update');
select is((select count(*)::int from public.inbox_items where kind = 'request_declined' and user_id = tests.uid('vic')), 2,
  'so is being declined');

select * from finish();
rollback;
