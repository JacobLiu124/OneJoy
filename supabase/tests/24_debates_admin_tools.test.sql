begin;
select plan(55);

select tests.create_user(n || '@test.local', n) from unnest(array['own','ted','cap','bob','rea','adm']) n;
update public.profiles set is_site_admin = false;
update public.profiles set is_site_admin = true where id = tests.uid('adm');
update public.app_switches set is_on = true where name = 'debates';
delete from public.debates;
create function tests.comment(s text, turn int, txt text) returns uuid language sql security definer set search_path = public as $$
  insert into public.debate_comments (debate_id, point_id, author_id, body)
  values (tests.did(s), tests.pid(s, turn), tests.uid('rea'), txt) returning id $$;
create function tests.report(s text, kind text, target uuid) returns uuid language plpgsql as $$
begin
  perform tests.act_as(tests.uid('bob'));
  perform public.report_debate(tests.did(s), kind, target, 'spam', 'Please look');
  perform set_config('role', 'postgres', true);
  return (select id from public.debate_reports order by status = 'open' desc, created_at desc limit 1);
end $$;
create function tests.mk5(s text, phase text default 'running', turn int default 5) returns void language sql as $$
  select tests.mk(s, '{own,ted}', '{cap,bob}', phase, turn);
  select tests.sent(s, t, 'Point ' || t) from generate_series(1, 4) t;
$$;
grant execute on all functions in schema tests to authenticated;

-- ---------- only for admins ----------
select tests.mk5('A1.');
select tests.act_as(tests.uid('own'));
select throws_ok($$ select public.restart_debate(tests.did('A1.')) $$, 'forbidden', 'nobody else restarts one');
select throws_ok($$ select public.rollback_debate(tests.pid('A1.', 3)) $$, 'forbidden', 'or goes back');
select throws_ok($$ select public.stop_debate(tests.did('A1.')) $$, 'forbidden', 'or closes one');
select throws_ok($$ select public.take_down_in_debate('point', tests.pid('A1.', 3)) $$, 'forbidden', 'or takes anything down');
reset role;

-- ---------- going back ----------
select tests.comment('A1.', 2, 'On two');
select tests.comment('A1.', 3, 'On three');
insert into public.debate_drafts (debate_id, side, turn_no, body, version) values (tests.did('A1.'), 'affirmative', 5, 'Half a point', 1);
update public.debates set deadline = now() + interval '1 hour' where statement = 'A1.';
select tests.act_as(tests.uid('adm'));
select public.rollback_debate(tests.pid('A1.', 3));
select is((select string_agg(body, ',' order by turn_no) from public.debate_points_view), 'Point 1,Point 2', 'that point and everything after it are gone');
select is((select string_agg(body, ',') from public.debate_comments_view), 'On two', 'with their comments');
select is((select string_agg(body, ',' order by turn_no) from public.debate_removed_text), 'Point 3,Point 4', 'the log keeps the words');
select results_eq($$ select action, actor_username, statement from public.debate_action_log $$, $$ values ('rollback', 't_adm', 'A1.') $$, 'and who did it');
reset role;
select results_eq($$ select turn_no, phase, deadline from public.debates where statement = 'A1.' $$, $$ values (3, 'running', now() + interval '12 hours') $$, 'that side starts again with its full time');
select is((select count(*)::int from public.debate_drafts), 0, 'drafts are cleared');
select is((select count(*)::int from public.inbox_items where kind = 'debate_rolled_back' and data = '{"side": "affirmative", "turn": 3}'), 4, 'both teams are told');
select tests.act_as(tests.uid('adm'));
select throws_ok($$ select public.rollback_debate((select id from public.debate_removed_text where turn_no = 3)) $$, 'already_removed', 'a second admin cannot undo it twice');
reset role;
select tests.sent('A1.', 3, 'A new three');
select tests.act_as(tests.uid('rea'));
select lives_ok($$ select public.add_debate_comment(tests.pid('A1.', 3), 'Again') $$, 'its reader can comment on the new one');
reset role;

select tests.mk5('C1.', 'closing', 7);
select tests.sent('C1.', 5, 'Point 5');
select tests.sent('C1.', 6, 'Point 6');
select tests.sent('C1.', 7, 'Closing', 'affirmative');
select tests.act_as(tests.uid('adm'));
select throws_ok($$ select public.rollback_debate(tests.pid('C1.', 7)) $$, 'forbidden', 'not back to a closing statement');
select throws_ok($$ select public.take_down_in_debate('point', tests.pid('C1.', 7)) $$, 'forbidden', 'or at one nobody can see yet');
select public.rollback_debate(tests.pid('C1.', 6));
reset role;
select is((select turn_no || phase from public.debates where statement = 'C1.'), '6running', 'from closing back to the last round');
select is((select count(*)::int from public.debate_points where debate_id = tests.did('C1.') and removed_at is null), 5, 'without the closing statement');

-- ---------- restarting and closing ----------
select tests.act_as(tests.uid('adm'));
select public.restart_debate(tests.did('C1.'));
select is((select count(*)::int from public.debate_points_view where debate_id = tests.did('C1.')), 0, 'a restart clears every point');
reset role;
select is((select turn_no from public.debates where statement = 'C1.'), 1, 'and goes back to the start');
select is((select count(*)::int from public.inbox_items where kind = 'debate_restarted'), 4, 'both teams are told');
select public.drop_member(tests.did('C1.'), tests.uid('cap'));
select public.drop_member(tests.did('C1.'), tests.uid('bob'));
select tests.act_as(tests.uid('adm'));
select throws_ok($$ select public.restart_debate(tests.did('C1.')) $$, 'side_empty', 'not with nobody on a side');
select public.stop_debate(tests.did('C1.'));
reset role;
select is((select phase || ' ' || outcome from public.debates where statement = 'C1.'), 'closed stopped', 'closing it gives nobody the win');
select tests.act_as(tests.uid('adm'));
select throws_ok($$ select public.stop_debate(tests.did('C1.')) $$, 'debate_over', 'only once');
select throws_ok($$ select public.restart_debate(tests.did('C1.')) $$, 'debate_over', 'and a closed debate stays closed');
reset role;

-- ---------- taking one thing down ----------
delete from public.debates;
select tests.mk5('T1.');
select tests.comment('T1.', 4, 'Nice');
select tests.comment('T1.', 1, 'Rude');
select tests.act_as(tests.uid('adm'));
select public.take_down_in_debate('point', tests.pid('T1.', 4));
select results_eq($$ select body, is_taken_down from public.debate_points_view where turn_no = 4 $$, $$ values ('', true) $$, 'a point leaves its place without the words');
select is((select count(*)::int from public.debate_comments_view where body = 'Nice'), 0, 'and takes its comments');
select throws_ok($$ select public.take_down_in_debate('point', tests.pid('T1.', 4)) $$, 'already_removed', 'once');
select public.take_down_in_debate('comment', (select id from public.debate_comments_view where body = 'Rude'));
select is((select count(*)::int from public.debate_comments_view), 0, 'a comment goes');
reset role;
select results_eq($$ select turn_no, deadline from public.debates where statement = 'T1.' $$, $$ values (5, now() + interval '10 hours') $$, 'the turn and the clock carry on');
select tests.act_as(tests.uid('rea'));
select results_eq($$ select body, deleted from public.debate_comments_view $$, $$ values (null::text, true) $$, 'its writer sees it was used');
select throws_ok($$ select public.add_debate_comment(tests.pid('T1.', 1), 'Again') $$, 'one_comment', 'and cannot write it again');
reset role;
select tests.act_as(tests.uid('adm'));
select public.rollback_debate(tests.pid('T1.', 4));
select is((select count(*)::int from public.debate_points_view where turn_no = 4), 0, 'going back past it clears its place');
reset role;

select tests.mk5('T2.', 'closed', 7);
select tests.sent('T2.', 7, 'Cruel goodbye', 'negative');
select tests.act_as(tests.uid('adm'));
select lives_ok($$ select public.take_down_in_debate('point', tests.pid('T2.', 7)) $$, 'a closing statement, once the debate is closed');
reset role;

-- ---------- taking the whole debate down ----------
select tests.mk5('D1.');
select tests.report('D1.', 'person', tests.uid('own'));
select tests.act_as(tests.uid('adm'));
select public.take_down_in_debate('debate', tests.did('D1.'));
select is((select count(*)::int from public.debate_list where statement = 'D1.'), 0, 'an admin cannot read it');
select is((select count(*)::int from public.similar_debates('D1.')), 0, 'it is not suggested');
select lives_ok($$ select public.penalise_from_report((select id from public.debate_report_queue), 'probation') $$, 'but can still penalise someone for it');
reset role;
select tests.act_as(tests.uid('ted'));
select is((select count(*)::int from public.debate_list where statement = 'D1.'), 0, 'nor can the people in it');
select results_eq($$ select statement from public.my_updates where kind = 'debate_taken_down' $$, $$ values (null::text) $$, 'they are told, without its words');
reset role;
select is((select phase || ' ' || outcome from public.debates where statement = 'D1.'), 'closed stopped', 'it is over, so it stops counting towards anyone''s three');

-- ---------- deleting for good ----------
delete from public.debates; delete from public.debate_reports; delete from public.debate_penalties;
select tests.mk5('G1.');
select tests.comment('G1.', 1, 'Vile');
select tests.report('G1.', 'comment', (select id from public.debate_comments));
select tests.report('G1.', 'point', tests.pid('G1.', 1));
select tests.report('G1.', 'statement', null);
select tests.report('G1.', 'person', tests.uid('own'));
create function tests.rk(k text) returns uuid language sql security definer set search_path = public as
  $$ select id from public.debate_reports where kind = k $$;
grant execute on function tests.rk(text) to authenticated;
select tests.act_as(tests.uid('adm'));
select public.delete_reported(tests.rk('comment'));
reset role;
select is((select body from public.debate_comments), null, 'a comment''s words go');
select tests.act_as(tests.uid('adm'));
select public.take_down_in_debate('point', tests.pid('G1.', 1));
select public.delete_reported(tests.rk('point'));
select is((select count(*)::int from public.debate_removed_text), 0, 'a point''s too, even from the log');
select throws_ok($$ select public.delete_reported(tests.rk('statement')) $$, 'debate_not_over', 'a whole debate only once it is closed');
select throws_ok($$ select public.delete_reported(tests.rk('person')) $$, 'forbidden', 'a person is not something to delete');
select public.stop_debate(tests.did('G1.'));
select lives_ok($$ select public.delete_reported(tests.rk('statement')) $$, 'then it goes');
reset role;
select is((select count(*)::int from public.debates), 0, 'completely');
select is((select string_agg(snapshot, ',' order by kind) from public.debate_reports where kind <> 'person'), 'Vile,Point 1,G1.', 'the reports keep what was said');
select tests.act_as(tests.uid('adm'));
select is((select count(*)::int from public.debate_report_queue where can_open), 0, 'with nothing left to open');
select throws_ok($$ select public.delete_reported(tests.rk('point')) $$, 'already_removed', 'or delete');
select lives_ok($$ select public.resolve_debate_report(tests.rk('point'), 'resolved') $$, 'but they can still be closed');
select is((select count(*)::int from public.debate_report_queue), 3, 'one at a time');
reset role;

-- ---------- an admin who is in the debate ----------
select tests.mk('M1.', '{adm,ted}', '{cap}', 'running', 2, true, true);
select tests.sent('M1.', 1, 'Mine');
select tests.act_as(tests.uid('adm'));
select lives_ok($$ select public.rollback_debate(tests.pid('M1.', 1)) $$, 'an admin can moderate a debate they are in');
reset role;
select tests.mk('M2.', '{own}', '{cap}', 'running', 1, true, true);
select tests.act_as(tests.uid('adm'));
select throws_ok($$ select public.stop_debate(tests.did('M2.')) $$, 'forbidden', 'but not a hidden one nobody has reported');
reset role;

-- ---------- a closing statement nobody else can see yet ----------
delete from public.debates; delete from public.debate_reports;
select tests.mk('L1.', '{own,ted}', '{cap,bob}', 'closing', 7);
select tests.sent('L1.', 7, 'Cruel goodbye', 'negative');
select tests.act_as(tests.uid('bob'));
select public.report_debate(tests.did('L1.'), 'point', tests.pid('L1.', 7, 'negative'), 'harassment', null);
reset role;
select tests.act_as(tests.uid('adm'));
select is((select thing_state from public.debate_report_queue), 'locked', 'a closing statement waits for the debate to close');
select throws_ok($$ select public.delete_reported(tests.rk('point')) $$, 'debate_not_over', 'and cannot be deleted before then');
reset role;

-- ---------- two reports about a debate that is then deleted ----------
delete from public.debate_reports;
select tests.mk('L2.', '{own}', '{cap}', 'closed', 7);
select tests.report('L2.', 'statement', null);
select tests.act_as(tests.uid('rea'));
select public.report_debate(tests.did('L2.'), 'statement', null, 'spam', null);
reset role;
create temp table one as select id from public.debate_reports limit 1;
grant select on one to authenticated;
select tests.act_as(tests.uid('adm'));
select public.delete_reported((select id from one));
select public.resolve_debate_report((select id from one), 'resolved');
select is((select count(*)::int from public.debate_report_queue), 0, 'closing one still closes both');
reset role;

select * from finish();
rollback;
