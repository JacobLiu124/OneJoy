begin;
select plan(34);

select tests.create_user(n || '@test.local', n) from unnest(array['own','ted','cap','vic','rea','adm','bob','ann']) n;
update public.profiles set is_site_admin = true where id = tests.uid('adm');
update public.profiles set timezone = 'Australia/Sydney' where id = tests.uid('ted');
update public.app_switches set is_on = true where name = 'debates';
delete from public.notices;

-- ---------- what probation stops ----------
select tests.mk('P1.', '{own,ted}', '{cap}');
select tests.mk('P2.', '{own}', '{cap}', 'upcoming');
select tests.sent('P1.', 1, 'Point one.');
insert into public.debate_requests (debate_id, user_id, side, kind) select tests.did('P2.'), tests.uid('vic'), 'negative', 'call_out';
insert into public.debate_penalties (user_id, until)
select tests.uid(n), now() + interval '30 days' from unnest(array['rea', 'ted', 'vic']) n;
select tests.act_as(tests.uid('rea'));
select throws_ok($$ select public.create_debate('New.', null, 'affirmative', 2, now() + interval '2 days', 12, false, false) $$, 'debate_probation', 'cannot start one');
select throws_ok($$ select public.request_to_join(tests.did('P2.'), 'negative', 'Please') $$, 'debate_probation', 'cannot ask to join');
select throws_ok($$ select public.add_debate_comment(tests.pid('P1.', 1), 'Hi') $$, 'debate_probation', 'cannot comment');
select is((select count(*)::int from public.debate_list where statement in ('P1.', 'P2.')), 2, 'can still read');
select is((select kind from public.my_debate_penalty()), 'debate_probation', 'and can see why');
reset role;
select tests.act_as(tests.uid('ted'));
select throws_ok($$ select public.save_draft(tests.did('P1.'), 1, 'x', 0) $$, 'debate_probation', 'cannot write');
reset role;
select tests.act_as(tests.uid('vic'));
select throws_ok($$ select public.answer_request((select id from public.debate_open_requests where is_mine), true) $$, 'debate_probation', 'cannot accept an invite');
reset role;
select tests.act_as(tests.uid('own'));
select throws_ok($$ select public.invite_to_debate(tests.did('P2.'), 't_rea', 'affirmative', false) $$, 'cannot_invite', 'cannot be invited, for no stated reason');
select is((select count(*)::int from public.my_debate_penalty()), 0, 'nothing shows for anyone else');
reset role;
update public.debate_penalties set until = now() - interval '1 minute' where user_id = tests.uid('rea');
select tests.act_as(tests.uid('rea'));
select lives_ok($$ select public.create_debate('New.', null, 'affirmative', 2, now() + interval '2 days', 12, false, false) $$, 'it ends by itself');
reset role;
delete from public.debate_penalties;
delete from public.debates;

-- ---------- giving it ----------
select tests.mk('A1.', '{ted,own,bob}', '{cap}');
select tests.mk('A2.', '{ted}', '{cap}', 'upcoming');
select tests.mk('A3.', '{ann}', '{vic,ted}', 'closing', 7);
select tests.mk('A4.', '{ann}', '{vic}', 'upcoming');
insert into public.debate_requests (debate_id, user_id, side, kind, reason) select tests.did('A4.'), tests.uid('ted'), 'negative', 'join', 'Me';
select public.apply_debate_penalty(tests.uid('ted'), 'probation');
select is((select until from public.debate_penalties), now() + interval '30 days', 'thirty days');
select is(public.debate_captain(tests.did('A1.'), 'affirmative'), tests.uid('own'), 'the longest-standing teammate takes over');
select is((select phase from public.debates where statement = 'A2.'), 'cancelled', 'their own upcoming debate is cancelled');
select is((select count(*)::int from public.debate_members where user_id = tests.uid('ted') and left_at is null
           and debate_id in (tests.did('A1.'), tests.did('A3.'))), 0, 'they are off every team');
select is((select status from public.debate_requests where user_id = tests.uid('ted')), 'withdrawn', 'and no longer asking to join any');
select is((select message from public.notices), 'A moderator has put you on probation from debates until '
  || to_char((now() + interval '30 days') at time zone 'Australia/Sydney', 'FMDD FMMonth YYYY')
  || '. You can still read them, but you can''t start, join or comment on one.', 'they are told until when, in their own time');
select is((select kind from public.notices), 'warning', 'on the banner they have to acknowledge');
update public.debate_penalties set until = now() + interval '1 day';
select public.apply_debate_penalty(tests.uid('ted'), 'probation');
select is((select until from public.debate_penalties), now() + interval '30 days', 'giving it again starts the 30 days again');

select public.apply_debate_penalty(tests.uid('ted'), 'ban');
select is(public.debate_penalty(tests.uid('ted')), 'debate_ban', 'a ban');
select is((select until from public.debate_penalties), null, 'has no end');
select throws_ok($$ select public.apply_debate_penalty(tests.uid('ted'), 'probation') $$, 'already_banned', 'probation does not shorten a ban');
select throws_ok($$ select public.apply_debate_penalty(tests.uid('bob'), 'other') $$, 'forbidden', 'nothing else is a penalty');

-- ---------- lifting it ----------
select tests.act_as(tests.uid('own'));
select throws_ok($$ select public.lift_debate_penalty(tests.uid('ted')) $$, 'forbidden', 'only a site admin lifts it');
select throws_ok($$ select public.apply_debate_penalty(tests.uid('bob'), 'ban') $$, '42501', null, 'nobody can give one directly');
reset role;
select tests.act_as(tests.uid('adm'));
select lives_ok($$ select public.lift_debate_penalty(tests.uid('ted')) $$, 'an admin lifts it');
reset role;
select is(public.debate_penalty(tests.uid('ted')), null, 'and it is gone');
select is((select message from public.notices where kind = 'info'), 'You can take part in debates again.', 'they are told');
select is((select action || ' ' || target_username from public.debate_actions), 'lift t_ted', 'and it is in the log');

-- ---------- being removed, and site-wide bans ----------
delete from public.debates;
select tests.mk('S1.', '{own,bob,ann}', '{cap}');
select tests.mk('S2.', '{own,bob}', '{cap}', 'upcoming', 1, true, true);
select public.drop_member(tests.did('S2.'), tests.uid('bob'), 'removed');
select ok((select was_removed and left_at is not null from public.debate_members
           where debate_id = tests.did('S2.') and user_id = tests.uid('bob')), 'someone removed before the start leaves a trace');
select ok(public.can_read_debate(tests.did('S2.'), tests.uid('bob')), 'and can still read a hidden debate');
select is((select data ->> 'name' from public.inbox_items where kind = 'member_removed' and user_id = tests.uid('own')), 'bob', 'their team is told');
select tests.act_as(tests.uid('adm'));
select public.mute_user(null, tests.uid('ann'), 7);
select public.ban_user(null, tests.uid('bob'), 'Spam');
reset role;
select is(public.my_side_in(tests.did('S1.'), tests.uid('bob')), null, 'a site-wide ban takes them off their teams');
select is(public.my_side_in(tests.did('S1.'), tests.uid('ann')), 'affirmative', 'a mute does not');
select tests.act_as(tests.uid('ann'));
select lives_ok($$ select public.save_draft(tests.did('S1.'), 1, 'Still here', 0) $$, 'and they can finish the debate');
reset role;

select * from finish();
rollback;
