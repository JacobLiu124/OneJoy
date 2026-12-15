begin;
select plan(49);

select tests.create_user(n || '@test.local', n) from unnest(array['own','ted','cap','vic','rea','blo','zed','dem']) n;
update public.profiles set is_demo = true where id = tests.uid('dem');
update public.app_switches set is_on = true where name = 'debates';
delete from public.notices;
create function tests.debate(s text) returns uuid language sql security definer set search_path = public as
  $$ select id from public.debates where statement = s $$;
-- The turn a page would be showing.
create function tests.turn(s text) returns int language sql security definer set search_path = public as
  $$ select turn_no from public.debates where statement = s $$;
create function tests.put(s text, aff text[], neg text[], phase text, turn int, due interval, hid boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare did uuid;
begin
  insert into public.debates (owner_id, owner_side, statement, team_size, starts_at, turn_hours, phase, turn_no, deadline, is_private, is_hidden)
  values (tests.uid(aff[1]), 'affirmative', s, 4, now() + case when phase = 'upcoming' then interval '2 days' else '-1 hour' end,
          12, phase, turn, now() + due, hid, hid) returning id into did;
  insert into public.debate_members (debate_id, user_id, side, role)
  select did, tests.uid(u), 'affirmative', case when i = 1 then 'captain' else 'member' end from unnest(aff) with ordinality x(u, i);
  insert into public.debate_members (debate_id, user_id, side, role)
  select did, tests.uid(u), 'negative', case when i = 1 then 'captain' else 'member' end from unnest(neg) with ordinality x(u, i);
end $$;
create function tests.say(s text, who text, txt text) returns void language plpgsql as $$
declare v int; begin
  perform tests.act_as(tests.uid(who));
  v := public.save_draft(tests.debate(s), tests.turn(s), txt, 0);
  perform public.send_point(tests.debate(s), tests.turn(s), v);
  perform set_config('role', 'postgres', true);
end $$;
create function tests.cid(txt text) returns uuid language sql security definer set search_path = public as
  $$ select id from public.debate_comments where body = txt $$;
create function tests.point(s text, turn int) returns uuid language sql security definer set search_path = public as
  $$ select id from public.debate_points where debate_id = tests.debate(s) and turn_no = turn $$;
grant execute on all functions in schema tests to authenticated;

-- ---------- readers' comments ----------
select tests.put('C1.', '{own}', '{cap}', 'running', 1, '10 hours');
select tests.act_as(tests.uid('rea'));
select throws_ok($$ select public.add_debate_comment(tests.point('C1.', 1), 'Early') $$, 'debate_not_found', 'nothing to comment on yet');
reset role;
select tests.say('C1.', 'own', 'Point one.');
select tests.act_as(tests.uid('rea'));
select throws_ok($$ select public.add_debate_comment(tests.point('C1.', 1), '  ') $$, 'comment_required', 'a comment needs words');
select throws_ok($$ select public.add_debate_comment(tests.point('C1.', 1), repeat('word ', 101)) $$, 'too_many_words', '101 words is too many');
select lives_ok($$ select public.add_debate_comment(tests.point('C1.', 1), repeat('word ', 99) || 'end') $$, '100 words is fine');
select throws_ok($$ select public.add_debate_comment(tests.point('C1.', 1), 'Again') $$, 'one_comment', 'one comment on each point');
select lives_ok($$ select public.delete_debate_comment((select id from public.debate_comments_view)) $$, 'you can delete yours');
select throws_ok($$ select public.add_debate_comment(tests.point('C1.', 1), 'Again') $$, 'one_comment', 'deleting does not give it back');
select results_eq($$ select body, deleted from public.debate_comments_view $$, $$ values (null::text, true) $$, 'the writer still sees it was used');
reset role;
select is((select count(*)::int from public.debate_comments where body is not null), 0, 'the text is really gone');
select tests.act_as(tests.uid('blo'));
select public.add_debate_comment(tests.point('C1.', 1), 'Round one from blo');
select is((select count(*)::int from public.debate_comments_view), 1, 'others do not see deleted comments');
reset role;
select tests.act_as(tests.uid('own'));
select throws_ok($$ select public.add_debate_comment(tests.point('C1.', 1), 'Me') $$, 'forbidden', 'debaters do not comment on their own debate');
select throws_ok($$ select public.delete_debate_comment(tests.cid('Round one from blo')) $$, 'forbidden', 'or delete other people''s');
reset role;
select tests.act_as(tests.uid('dem'));
select throws_ok($$ select public.add_debate_comment(tests.point('C1.', 1), 'Demo') $$, 'demo_read_only', 'the demo account only reads');
select is((select count(*)::int from public.debate_points_view), 1, 'but it can read');
reset role;

select tests.say('C1.', 'cap', 'Answer one.');
select tests.act_as(tests.uid('rea'));
select lives_ok($$ select public.add_debate_comment(tests.point('C1.', 2), 'On the answer, from rea') $$, 'the other side''s point takes its own comment');
select is((select point_id from public.debate_comments_view where body = 'On the answer, from rea'), tests.point('C1.', 2), 'and it is filed under that point');
select public.block_user(tests.uid('blo'));
select is((select count(*)::int from public.debate_comments_view where body = 'Round one from blo'), 0, 'comments from people you blocked are hidden');
reset role;
select tests.act_as(tests.uid('blo'));
select public.delete_my_account();
reset role;
select tests.act_as(tests.uid('rea'));
select is((select count(*)::int from public.debate_comments_view where body = 'Round one from blo'), 0, 'even once they have left OneJoy');
reset role;
select tests.act_as(tests.uid('own'));
select is((select author_name::text from public.debate_comments_view where body = 'Round one from blo'), 'Former user', 'everyone else sees Former user');
reset role;
select tests.say('C1.', 'own', 'Point two.');
update public.debates set phase = 'closing', turn_no = 7 where statement = 'C1.';
insert into public.debate_points (debate_id, side, turn_no, body, author_id)
values (tests.debate('C1.'), 'affirmative', 7, 'Thank you.', tests.uid('own'));
update public.debate_points set removed_at = now() where id = tests.point('C1.', 3);
select tests.act_as(tests.uid('zed'));
select lives_ok($$ select public.add_debate_comment(tests.point('C1.', 2), 'During closing') $$, 'an earlier point stays open until the debate ends');
select throws_ok($$ select public.add_debate_comment(tests.point('C1.', 7), 'Nice') $$, 'debate_not_found', 'closing statements take no comments');
select throws_ok($$ select public.add_debate_comment(tests.point('C1.', 3), 'Gone') $$, 'debate_not_found', 'nor does a point that was taken down');
reset role;
update public.debates set phase = 'closed' where statement = 'C1.';
select tests.act_as(tests.uid('vic'));
select throws_ok($$ select public.add_debate_comment(tests.point('C1.', 2), 'Late') $$, 'comments_closed', 'a closed debate takes no comments');
reset role;
select tests.act_as(tests.uid('zed'));
select lives_ok($$ select public.delete_debate_comment(tests.cid('During closing')) $$, 'but you can still delete yours');
reset role;

select tests.put('H1.', '{own}', '{cap}', 'running', 1, '10 hours', true);
select tests.say('H1.', 'own', 'Hidden point.');
select tests.act_as(tests.uid('rea'));
select throws_ok($$ select public.add_debate_comment(tests.point('H1.', 1), 'Hi') $$, 'debate_not_found', 'an outsider cannot reach a hidden debate');
reset role;
insert into public.debate_requests (debate_id, user_id, side, kind) values (tests.debate('H1.'), tests.uid('vic'), 'negative', 'invite');
select tests.act_as(tests.uid('vic'));
select throws_ok($$ select public.add_debate_comment(tests.point('H1.', 1), 'Hi') $$, 'forbidden', 'hidden debates have no comments at all');
reset role;
delete from public.debates;
delete from public.inbox_items;

-- ---------- needs you ----------
select tests.put('T1.', '{own,ted}', '{cap,vic}', 'running', 1, '5 hours');
select tests.act_as(tests.uid('own'));
select results_eq($$ select kind::text, statement::text, due_at from public.my_tasks $$,
  $$ values ('your_turn', 'T1.', now() + interval '5 hours') $$, 'the side to move is told');
select public.save_draft(tests.debate('T1.'), tests.turn('T1.'), 'Ready to go.', 0);
select public.mark_draft_ready(tests.debate('T1.'), tests.turn('T1.'), 1);
select is((select count(*)::int from public.my_tasks), 0, 'the writer has done their part');
reset role;
update public.debates set deadline = now() + interval '2 hours' where statement = 'T1.';
select tests.act_as(tests.uid('own'));
select is((select kind::text from public.my_tasks), 'your_turn', 'until the captain can send it alone');
reset role;
update public.debates set deadline = now() + interval '5 hours' where statement = 'T1.';
select tests.act_as(tests.uid('own'));
reset role;
select tests.act_as(tests.uid('ted'));
select is((select kind::text from public.my_tasks), 'approve_draft', 'their teammate is');
reset role;
select tests.act_as(tests.uid('cap'));
select is((select count(*)::int from public.my_tasks), 0, 'the other side has nothing to do');
reset role;
select tests.act_as(tests.uid('ted'));
select public.send_point(tests.debate('T1.'), tests.turn('T1.'), 1);
select is((select count(*)::int from public.my_tasks), 0, 'sending clears it for the sender');
select is((select count(*)::int from public.my_updates), 0, 'who is not told about their own point');
reset role;
select tests.act_as(tests.uid('own'));
select is((select count(*)::int from public.my_tasks), 0, 'and for the teammate');
select results_eq($$ select kind::text, statement::text, data ->> 'side' from public.my_updates $$,
  $$ values ('new_point', 'T1.', 'affirmative') $$, 'who hears it went out');
reset role;
update public.debates set deadline = now() - interval '1 second' where statement = 'T1.';
select tests.act_as(tests.uid('cap'));
select is((select count(*)::int from public.my_tasks), 0, 'a turn whose time is up needs nobody');
reset role;
update public.debates set phase = 'closing', turn_no = 7, deadline = now() + interval '5 hours' where statement = 'T1.';
select is((select count(*)::int from (select tests.act_as(tests.uid('cap'))) x), 1, 'switch to cap');
select is((select kind::text from public.my_tasks), 'your_turn', 'closing statements are both sides'' turn');
reset role;

select tests.put('T2.', '{own}', '{}', 'upcoming', null, null);
select tests.act_as(tests.uid('own'));
select public.invite_to_debate(tests.debate('T2.'), 't_cap', 'negative', true);
reset role;
select tests.act_as(tests.uid('zed'));
select public.request_to_join(tests.debate('T2.'), 'negative', 'I would love to.');
reset role;
select tests.act_as(tests.uid('own'));
select results_eq($$ select kind::text, name::text, reason from public.my_tasks where statement = 'T2.' $$,
  $$ values ('join_request', 'zed', 'I would love to.') $$, 'the owner is asked while the side has no captain');
reset role;
select tests.act_as(tests.uid('cap'));
select results_eq($$ select kind::text, name::text, as_captain from public.my_tasks where statement = 'T2.' $$,
  $$ values ('invited', 'own', true) $$, 'the called-out person is asked');
select public.answer_request((select request_id from public.my_tasks where statement = 'T2.'), true);
select is((select kind::text from public.my_tasks where statement = 'T2.'), 'join_request', 'once captain, they answer for their side');
reset role;
select tests.act_as(tests.uid('own'));
select is((select count(*)::int from public.my_tasks where statement = 'T2.'), 0, 'and the owner no longer does');
reset role;

-- ---------- updates ----------
insert into public.notices (user_id, kind, message) values (tests.uid('own'), 'info', 'Your denomination was approved.'),
  (tests.uid('own'), 'warning', 'Be kind.');
select tests.act_as(tests.uid('own'));
select is((select array_agg(message order by message) from public.my_updates where kind = 'notice'), array['Your denomination was approved.'],
  'information notices join the updates, warnings do not');
select public.mark_updates_read();
select is((select count(*)::int from public.my_updates where read_at is null), 0, 'reading marks them read');
reset role;
select is((select count(*)::int from public.notices where kind = 'warning' and acknowledged_at is null), 1, 'a warning still waits to be acknowledged');
select is((select count(*)::int from public.inbox_items where user_id <> tests.uid('own') and read_at is not null), 0, 'only your own');
select tests.act_as(tests.uid('zed'));
select is((select count(*)::int from public.my_updates), 0, 'nobody sees another person''s updates');
reset role;
update public.inbox_items set read_at = now() - interval '31 days' where user_id = tests.uid('own');
select public.debates_cleanup();
select is((select count(*)::int from public.inbox_items where user_id = tests.uid('own')), 0, 'read updates go after 30 days');

update public.app_switches set is_on = false where name = 'debates';
delete from public.debate_testers;
select tests.act_as(tests.uid('cap'));
select is((select count(*)::int from public.my_tasks) + (select count(*)::int from public.my_updates), 0, 'switch off: the Inbox is empty');
reset role;

select * from finish();
rollback;
