begin;
select plan(58);

select tests.create_user(n || '@test.local', n) from unnest(array['own','ted','cap','bob','rea','two','adm','ad2','gone']) n;
update public.profiles set is_site_admin = false;
update public.profiles set is_site_admin = true where id in (tests.uid('adm'), tests.uid('ad2'));
update public.app_switches set is_on = true where name = 'debates';
delete from public.notices;
delete from public.debates;
create function tests.report(s text, who text, kind text, target uuid, note text default null) returns void language plpgsql as $$
begin
  perform tests.act_as(tests.uid(who));
  perform public.report_debate(tests.did(s), kind, target, 'harassment', note);
  perform set_config('role', 'postgres', true);
end $$;
create function tests.rid(who text default null) returns uuid language sql security definer set search_path = public as
  $$ select id from public.debate_reports where who is null or reporter_id = tests.uid(who) limit 1 $$;
create function tests.about(who text) returns uuid language sql security definer set search_path = public as
  $$ select id from public.debate_reports where target_username = who limit 1 $$;
grant execute on all functions in schema tests to authenticated;

-- ---------- reporting ----------
select tests.mk('R1.', '{own,ted}', '{cap,bob}');
select tests.sent('R1.', 1, trim(repeat('word ', 500)));
select tests.sent('R1.', 7, 'Closing.', 'negative');
insert into public.debate_comments (debate_id, point_id, author_id, body)
values (tests.did('R1.'), tests.pid('R1.', 1), tests.uid('gone'), 'You fool');
select lives_ok($$ select tests.report('R1.', 'rea', 'statement', null) $$, 'a reader reports the statement');
select lives_ok($$ select tests.report('R1.', 'rea', 'point', tests.pid('R1.', 1)) $$, 'a point');
select lives_ok($$ select tests.report('R1.', 'rea', 'comment', (select id from public.debate_comments)) $$, 'and a comment');
select lives_ok($$ select tests.report('R1.', 'two', 'comment', (select id from public.debate_comments)) $$, 'someone else can report the same one');
select throws_ok($$ select tests.report('R1.', 'rea', 'comment', (select id from public.debate_comments)) $$, 'already_reported', 'once each');
reset role;
select throws_ok($$ select tests.report('R1.', 'rea', 'person', tests.uid('cap'), 'Rude') $$, 'forbidden', 'a reader cannot report a person');
reset role;
select throws_ok($$ select tests.report('R1.', 'bob', 'person', tests.uid('cap')) $$, 'note_required', 'reporting a person needs a note');
reset role;
select throws_ok($$ select tests.report('R1.', 'bob', 'person', tests.uid('rea'), 'x') $$, 'forbidden', 'only someone in the debate');
reset role;
select throws_ok($$ select tests.report('R1.', 'own', 'statement', null) $$, 'forbidden', 'nobody reports themselves');
reset role;
select throws_ok($$ select tests.report('R1.', 'own', 'point', tests.pid('R1.', 7)) $$, 'forbidden', 'the other side''s closing statement is not out yet');
reset role;
select public.drop_member(tests.did('R1.'), tests.uid('bob'));
select lives_ok($$ select tests.report('R1.', 'bob', 'person', tests.uid('cap'), 'He sent rubbish') $$, 'someone who left can still report a captain');
select lives_ok($$ select tests.report('R1.', 'adm', 'person', tests.uid('own'), 'Seen it myself') $$, 'and so can an admin');

-- ---------- the queue ----------
select tests.act_as(tests.uid('adm'));
select is((select count(*)::int from public.debate_report_queue), 6, 'an admin sees them all');
select is((select public.word_count(snapshot) from public.debate_report_queue where kind = 'point'), 500, 'with the whole point');
select is((select target_username from public.debate_report_queue where kind = 'statement'), 't_own', 'and whose it is');
select is((select count(*)::int from public.my_tasks where kind = 'review_reports'), 1, 'one thing in their Inbox for the debate');
reset role;
select tests.act_as(tests.uid('rea'));
select is((select count(*)::int from public.debate_report_queue), 0, 'nobody else sees the queue');
select is((select count(*)::int from public.my_tasks), 0, 'or has it in their Inbox');
select throws_ok($$ select public.resolve_debate_report(tests.rid(), 'resolved') $$, 'forbidden', 'or closes a report');
select throws_ok($$ select public.penalise_from_report(tests.rid(), 'ban') $$, 'forbidden', 'or gives a penalty');
select throws_ok($$ select * from public.debate_reports $$, '42501', null, 'or reads the table');
reset role;

-- The author deletes it, then their account: the report still stands.
select tests.act_as(tests.uid('gone'));
select public.delete_debate_comment((select id from public.debate_comments_view));
reset role;
delete from auth.users where id = tests.uid('gone');
select is((select distinct snapshot || ' / ' || target_username from public.debate_reports where kind = 'comment'), 'You fool / t_gone', 'a report keeps what was said and by whom');
select tests.act_as(tests.uid('adm'));
select throws_ok($$ select public.penalise_from_report((select id from public.debate_report_queue where kind = 'comment' limit 1), 'probation') $$, 'no_such_person', 'there is nobody left to penalise');
select public.resolve_debate_report((select id from public.debate_report_queue where kind = 'comment' limit 1), 'resolved');
select is((select count(*)::int from public.debate_report_queue where kind = 'comment'), 0, 'closing one closes every report about the same thing');
select is((select count(*)::int from public.debate_report_queue), 4, 'and no others');
reset role;

-- ---------- penalties ----------
select tests.act_as(tests.uid('adm'));
select lives_ok($$ select public.penalise_from_report((select id from public.debate_report_queue where kind = 'person' and target_username = 't_cap'), 'probation') $$, 'an admin gives probation');
select is((select username from public.debate_penalty_list), 't_cap', 'and sees who is on it');
select is((select count(*)::int from public.debate_report_queue where target_username = 't_cap' and kind = 'person'), 1, 'the report stays until they are done');
select throws_ok($$ select public.penalise_from_report((select id from public.debate_report_queue where kind = 'person' and target_username = 't_cap'), 'probation') $$, 'already_on_probation', 'a second admin does not start it again');
select lives_ok($$ select public.penalise_from_report((select id from public.debate_report_queue where kind = 'person' and target_username = 't_cap'), 'ban') $$, 'but can make it a ban');
select public.resolve_debate_report((select id from public.debate_report_queue where target_username = 't_cap' and kind = 'person'), 'resolved');
reset role;
select is(public.my_side_in(tests.did('R1.'), tests.uid('cap')), null, 'they are off the team');
select is((select string_agg(action, ',' order by action) from public.debate_actions where debate_id = tests.did('R1.')), 'ban,probation', 'and it is in the log');
select tests.act_as(tests.uid('rea'));
select is((select count(*)::int from public.debate_penalty_list), 0, 'the list is for admins only');
reset role;

-- ---------- hidden debates ----------
delete from public.debates; delete from public.debate_reports; delete from public.debate_penalties;
select tests.mk('H1.', '{own,ted}', '{cap}', 'running', 1, true, true);
select tests.act_as(tests.uid('adm'));
select is((select count(*)::int from public.debate_list), 0, 'admins cannot see a hidden debate');
select throws_ok($$ select public.report_debate(tests.did('H1.'), 'statement', null, 'spam', null) $$, 'debate_not_found', 'or report it to let themselves in');
reset role;
select tests.report('H1.', 'ted', 'person', tests.uid('own'), 'Trolling us');
select tests.act_as(tests.uid('adm'));
select results_eq($$ select statement, only_by_report, i_can_moderate from public.debate_list $$, $$ values ('H1.', true, true) $$, 'a report from inside opens it');
select is((select count(*)::int from public.similar_debates('H1.')), 0, 'it is still never suggested');
select public.resolve_debate_report((select id from public.debate_report_queue), 'dismissed');
select is((select count(*)::int from public.debate_list), 0, 'and it closes again once that is done');
reset role;

-- ---------- removals ----------
delete from public.debates; delete from public.debate_reports; delete from public.debate_actions;
select tests.mk('H2.', '{own,bob}', '{cap}', 'running', 1, true, true);
select tests.mk('V2.', '{own,bob}', '{cap}', 'running', 1, true);
select tests.mk('W2.', '{own,ted}', '{cap}');
select tests.act_as(tests.uid('own'));
select public.start_removal_vote(tests.did('H2.'), tests.uid('bob'), 'Hidden');
select public.start_removal_vote(tests.did('V2.'), tests.uid('bob'), 'Wrote nonsense');
select public.start_removal_vote(tests.did('W2.'), tests.uid('ted'), 'Argued with me');
reset role;
select is((select string_agg(snapshot, ',' order by snapshot) from public.debate_reports where kind = 'removal'), 'Argued with me,Wrote nonsense', 'removals are reviewed, but not from a hidden debate');
select tests.act_as(tests.uid('adm'));
select public.penalise_from_report((select id from public.debate_report_queue where target_username = 't_bob'), 'probation');
select is((select count(*)::int from public.debate_report_queue where target_username = 't_bob'), 0, 'a penalty settles a removal');
select public.resolve_debate_report((select id from public.debate_report_queue where target_username = 't_ted'), 'dismissed');
reset role;
select is(public.debate_penalty(tests.uid('ted')), null, 'deciding it was not trolling gives no penalty');
select is(public.my_side_in(tests.did('W2.'), tests.uid('ted')), null, 'but the team''s decision stands');
select tests.act_as(tests.uid('ad2'));
select throws_ok($$ select public.penalise_from_report(tests.about('t_bob'), 'ban') $$, 'report_handled', 'a second admin is told it is done');
reset role;

-- ---------- admins in the debate ----------
delete from public.debates; delete from public.debate_reports; delete from public.debate_penalties;
select tests.mk('I1.', '{adm,ted}', '{cap}', 'running', 1, true, true);
select tests.sent('I1.', 1, 'By adm');
select tests.report('I1.', 'ted', 'person', tests.uid('cap'), 'Rude');
select tests.act_as(tests.uid('adm'));
select is((select count(*)::int from public.debate_report_queue), 1, 'an admin on a team sees reports about the others');
select lives_ok($$ select public.penalise_from_report((select id from public.debate_report_queue), 'probation') $$, 'and can act on them');
reset role;
delete from public.debate_reports;
select tests.report('I1.', 'ted', 'point', tests.pid('I1.', 1));
select tests.act_as(tests.uid('adm'));
select is((select count(*)::int from public.debate_report_queue), 0, 'not one about themselves');
select is((select count(*)::int from public.my_tasks where kind = 'review_reports'), 0, 'which is not in their Inbox either');
select is(public.debate_reports_for_others(), 1, 'they know one is waiting');
select throws_ok($$ select public.resolve_debate_report(tests.rid(), 'dismissed') $$, 'forbidden', 'and cannot make it go away');
reset role;
select tests.act_as(tests.uid('ad2'));
select is((select target_username from public.debate_report_queue), 't_adm', 'the other admin gets it');
select is(public.debate_reports_for_others(), 0, 'and has none about themselves');
reset role;

-- ---------- switched off ----------
update public.app_switches set is_on = false where name = 'debates';
select throws_ok($$ select tests.report('I1.', 'ted', 'statement', null) $$, 'debates_off', 'no reports while debates are off');
reset role;
select tests.act_as(tests.uid('ad2'));
select is((select count(*)::int from public.debate_report_queue), 0, 'and no queue');
reset role;

-- ---------- people who have gone ----------
update public.app_switches set is_on = true where name = 'debates';
delete from public.debates; delete from public.debate_reports; delete from public.debate_penalties;
select tests.mk('P1.', '{own,ted}', '{cap,bob}');
select public.drop_member(tests.did('P1.'), tests.uid('ted'));
select tests.act_as(tests.uid('own'));
select results_eq($$ select username, side from public.debate_former_people $$, $$ values ('t_ted', 'affirmative') $$, 'their team still sees who left');
select lives_ok($$ select public.report_debate(tests.did('P1.'), 'person', tests.uid('ted'), 'other', 'Wiped our draft and left') $$, 'and can report them');
reset role;
select tests.act_as(tests.uid('rea'));
select is((select count(*)::int from public.debate_former_people), 0, 'a reader does not');
reset role;

-- ---------- what can still be taken down ----------
select tests.sent('P1.', 1, 'Point');
insert into public.debate_comments (debate_id, point_id, author_id, body) values (tests.did('P1.'), tests.pid('P1.', 1), tests.uid('rea'), 'Rude');
select tests.report('P1.', 'two', 'comment', (select id from public.debate_comments));
select tests.act_as(tests.uid('adm'));
select is((select thing_state from public.debate_report_queue where kind = 'comment'), 'up', 'a reported comment can be taken down');
reset role;
select tests.act_as(tests.uid('rea'));
select public.delete_debate_comment((select id from public.debate_comments_view));
reset role;
select tests.act_as(tests.uid('adm'));
select is((select thing_state from public.debate_report_queue where kind = 'comment'), 'gone', 'not once its writer deleted it');
reset role;

select * from finish();
rollback;
