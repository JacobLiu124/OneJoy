begin;
select plan(71);

select tests.create_user(n || '@test.local', n, case when n = 'own' then 'Pacific/Auckland' else 'UTC' end)
from unnest(array['own','ted','cap','bob','rea','adm']) n;
update public.profiles set is_site_admin = (id = tests.uid('adm'));
update public.app_switches set is_on = true where name = 'debates';
delete from public.debates;
delete from public.debate_testers;
select vault.create_secret('http://example.invalid', 'project_url')
where not exists (select 1 from vault.secrets where name = 'project_url');
create function tests.left(s text, wait interval) returns void language sql security definer set search_path = public as $$
  update public.debates set deadline = now() + wait where statement = s $$;
-- Queues, then says who has a reminder for this debate and how each one stands.
create function tests.due(s text) returns text language plpgsql as $$
begin
  perform public.queue_debate_reminders();
  return (select string_agg(p.display_name || ' ' || r.status, ',' order by p.display_name, r.status)
          from public.debate_reminders r join public.profiles p on p.id = r.user_id where r.debate_id = tests.did(s));
end $$;
create function tests.fresh(s text, phase text default 'running', turn int default 1) returns void language sql as $$
  delete from public.debates;
  select tests.mk(s, '{own,ted}', '{cap,bob}', phase, turn);
  select tests.left(s, '3 hours');
$$;

-- ---------- who is due ----------
select tests.fresh('R1.');
select tests.left('R1.', '3 hours 1 minute');
select is(tests.due('R1.'), null, 'nobody while there is more than 3 hours left');
select tests.left('R1.', '3 hours');
select is(tests.due('R1.'), 'own waiting,ted waiting', 'at 3 hours, everyone on the side whose turn it is');
select is(tests.due('R1.'), 'own waiting,ted waiting', 'once each');
select tests.fresh('R2.', 'running', 2);
select is(tests.due('R2.'), 'bob waiting,cap waiting', 'the other side on its turn');
select tests.fresh('R3.');
select tests.left('R3.', '0 seconds');
select is(tests.due('R3.'), null, 'nobody once time is up');
select tests.fresh('R4.', 'closing', 7);
select tests.sent('R4.', 7, 'Thank you', 'affirmative');
select is(tests.due('R4.'), 'bob waiting,cap waiting', 'in closing, only the side that has not sent');
select tests.fresh('R5.', 'upcoming');
select is(tests.due('R5.'), null, 'nobody before it starts');
select tests.fresh('R6.', 'closed', 7);
select is(tests.due('R6.'), null, 'or after it closes');

select tests.fresh('R7.');
select tests.due('R7.');
select tests.act_as(tests.uid('adm'));
select public.restart_debate(tests.did('R7.'));
reset role;
select is(tests.due('R7.'), 'own skipped,ted skipped', 'a restart ends the old ones');
select tests.left('R7.', '2 hours');
select is(tests.due('R7.'), 'own skipped,own waiting,ted skipped,ted waiting', 'and the new turn gets its own');

-- ---------- who is left out ----------
select tests.fresh('R8.');
select public.drop_member(tests.did('R8.'), tests.uid('ted'));
select is(tests.due('R8.'), 'own waiting', 'not someone who has left');
select tests.fresh('R9.');
update auth.users set email_confirmed_at = null where id = tests.uid('ted');
select is(tests.due('R9.'), 'own waiting', 'not an address nobody has confirmed');
update auth.users set email_confirmed_at = now() where id = tests.uid('ted');
select tests.fresh('R10.');
insert into public.global_restrictions (user_id, banned) values (tests.uid('ted'), true);
select is(tests.due('R10.'), 'own waiting', 'not someone banned from the site');
update public.global_restrictions set banned = false, muted_until = now() + interval '1 day' where user_id = tests.uid('ted');
select tests.fresh('R10b.');
select is(tests.due('R10b.'), 'own waiting,ted waiting', 'but someone muted can still finish a debate');
delete from public.global_restrictions;
select tests.fresh('R11.');
update public.profiles set is_demo = true where id = tests.uid('ted');
select is(tests.due('R11.'), 'own waiting', 'not the demo account');
select tests.act_as(tests.uid('ted'));
select throws_ok($$ select public.set_debate_emails(false) $$, 'demo_read_only', 'which cannot change the setting');
reset role;
update public.profiles set is_demo = false where id = tests.uid('ted');

select tests.fresh('R12.');
select tests.act_as(tests.uid('ted'));
select is(public.my_debate_emails(), true, 'emails are on to begin with');
select public.set_debate_emails(false);
select public.set_debate_emails(false);
select is(public.my_debate_emails(), false, 'and can be turned off');
reset role;
select tests.act_as(tests.uid('own'));
select is(public.my_debate_emails(), true, 'for that person only');
reset role;
select is(tests.due('R12.'), 'own waiting', 'nobody is emailed after turning them off');
select tests.act_as(tests.uid('ted'));
select public.set_debate_emails(true);
select is(public.my_debate_emails(), true, 'and on again');
reset role;

update public.app_switches set is_on = false where name = 'debates';
select tests.fresh('R13.');
select is(tests.due('R13.'), null, 'nobody while debates are off');
insert into public.debate_testers (user_id) values (tests.uid('own'));
select is(tests.due('R13.'), 'own waiting', 'except people testing them');
delete from public.debate_testers;
update public.app_switches set is_on = true where name = 'debates';

-- ---------- taking them ----------
select tests.fresh('C1.');
select tests.due('C1.');
select results_eq(
  $$ select email, display_name, timezone, statement, is_hidden, side, is_closing, deadline
     from public.claim_debate_reminders() order by email $$,
  $$ values ('own@test.local', 'own', 'Pacific/Auckland', 'C1.', false, 'affirmative', false, now() + interval '3 hours'),
            ('ted@test.local', 'ted', 'UTC', 'C1.', false, 'affirmative', false, now() + interval '3 hours') $$,
  'everything the email needs');
select is((select count(*)::int from public.claim_debate_reminders()), 0, 'nobody can take the same ones again');
update public.debate_reminders set claimed_at = now() - interval '6 minutes';
select is((select count(*)::int from public.claim_debate_reminders()), 2, 'until 5 minutes go by without an answer');
update public.debate_reminders set claimed_at = now() - interval '6 minutes';
select is((select count(*)::int from public.claim_debate_reminders()), 0, 'the last try waits longer, so there is time to fix what broke');
update public.debate_reminders set claimed_at = now() - interval '61 minutes';
select is((select count(*)::int from public.claim_debate_reminders()), 2, 'a third time, after an hour');
update public.debate_reminders set claimed_at = now() - interval '61 minutes';
select is((select count(*)::int from public.claim_debate_reminders()), 0, 'and no more');

select tests.fresh('C2.');
select tests.due('C2.');
select tests.sent('C2.', 1, 'Just in time');
select public.start_turn(tests.did('C2.'), 2);
select is((select count(*)::int from public.claim_debate_reminders()), 0, 'nothing once the point is in');
select is(tests.due('C2.'), 'own skipped,ted skipped', 'those are skipped');

select tests.fresh('C3.');
select tests.due('C3.');
select tests.left('C3.', '-1 minute');
update public.debate_reminders set deadline = now() - interval '1 minute';
select is((select count(*)::int from public.claim_debate_reminders()), 0, 'nothing once the time is up');
select is(tests.due('C3.'), 'own failed,ted failed', 'those never went out');

select tests.fresh('C4.');
select tests.due('C4.');
insert into public.debate_reminders (debate_id, user_id, side, turn_no, deadline, status, sent_at)
select tests.did('C4.'), tests.uid('own'), 'affirmative', 1, now() - n * interval '1 second', 'sent', now() - interval '1 hour'
from generate_series(1, 299) n;
select is((select count(*)::int from public.claim_debate_reminders()), 1, 'the 300th in a day goes out');
update public.debate_reminders set status = 'sent', sent_at = now() where claimed_at is not null;
select is((select count(*)::int from public.claim_debate_reminders()), 0, 'and then they wait');
update public.debate_reminders set sent_at = now() - interval '25 hours' where status = 'sent';
select is((select count(*)::int from public.claim_debate_reminders()), 1, 'until there is room');

select tests.fresh('C5.');
select tests.mk('C6.', '{bob}', '{rea}');
select tests.left('C6.', '1 hour');
select public.queue_debate_reminders();
select is((select statement from public.claim_debate_reminders() limit 1), 'C6.', 'least time left goes first');

-- ---------- reporting back ----------
select tests.fresh('F1.');
select tests.due('F1.');
create temp table took as select id, display_name from public.claim_debate_reminders();
select public.finish_debate_reminder((select id from took where display_name = 'own'));
select public.finish_debate_reminder((select id from took where display_name = 'ted'), 'refused: <ted@test.local> ' || repeat('x', 300));
select is(tests.due('F1.'), 'own sent,ted waiting', 'one fault does not touch the other');
select is((select error from public.debate_reminders where status = 'waiting'), left('refused: <[address]> ' || repeat('x', 300), 200), 'no address is kept, and not much text');
select ok((select sent_at from public.debate_reminders where status = 'sent') is not null, 'when it went is kept');
update public.debate_reminders set claimed_at = now() - interval '6 minutes';
select public.claim_debate_reminders();
update public.debate_reminders set claimed_at = now() - interval '61 minutes' where status = 'waiting';
select public.claim_debate_reminders();
select public.finish_debate_reminder((select id from took where display_name = 'ted'), 'refused');
select is(tests.due('F1.'), 'own sent,ted failed', 'the third fault is the last');

-- ---------- the timer ----------
create function tests.calls() returns int language sql security definer as $$ select count(*)::int from net.http_request_queue $$;
delete from vault.secrets where name = 'project_url';
select tests.fresh('T1.');
delete from net.http_request_queue;
select public.debate_reminders_tick();
select is((select count(*)::int from public.debate_reminders) + tests.calls(), 0, 'nothing at all until it is set up');
select is((select count(*)::int from public.claim_debate_reminders()), 0, 'even if someone calls the sender themselves');
select vault.create_secret('http://example.invalid/', 'project_url');
select public.debate_reminders_tick();
select is((select url from net.http_request_queue), 'http://example.invalid/functions/v1/debate-reminders', 'then the sender is called');
delete from net.http_request_queue;
select public.claim_debate_reminders();
select public.debate_reminders_tick();
select is(tests.calls(), 0, 'not while they are on their way');
select public.finish_debate_reminder(id) from public.debate_reminders;
update public.debate_reminders set claimed_at = now() - interval '1 hour';
select public.debate_reminders_tick();
select is(tests.calls(), 0, 'or once they have gone');
select is((select count(*)::int from cron.job where jobname = 'debate-reminders' and schedule = '* * * * *'), 1, 'every minute');

-- ---------- when emails stop ----------
select tests.fresh('H1.');
insert into public.debate_reminders (debate_id, user_id, side, turn_no, deadline, status, created_at)
select tests.did('H1.'), tests.uid('own'), 'affirmative', 1, now() + n * interval '1 second', s, now() - ago
from (values (1, 'failed', interval '1 hour'), (2, 'waiting', interval '21 minutes'), (3, 'waiting', interval '5 minutes'),
             (4, 'sent', interval '1 hour'), (5, 'skipped', interval '1 hour'), (6, 'failed', interval '25 hours')) v(n, s, ago);
select tests.act_as(tests.uid('adm'));
select results_eq($$ select is_set_up, unsent from public.reminder_health() $$, $$ values (true, 2) $$, 'an admin sees how many are stuck');
reset role;
delete from vault.secrets where name = 'project_url';
select tests.act_as(tests.uid('adm'));
select is((select is_set_up from public.reminder_health()), false, 'and when nothing is set up');
reset role;
select tests.act_as(tests.uid('own'));
select throws_ok($$ select public.reminder_health() $$, 'forbidden', 'nobody else does');
reset role;

-- ---------- keeping and deleting ----------
update public.debate_reminders set created_at = now() - interval '31 days';
select public.debates_cleanup();
select is((select count(*)::int from public.debate_reminders), 0, 'gone after 30 days');
select tests.fresh('F3.');
select tests.due('F3.');
insert into public.debate_email_opt_outs (user_id) values (tests.uid('own'));
delete from auth.users where id = tests.uid('own');
select is((select count(*)::int from public.debate_reminders where user_id is distinct from tests.uid('ted'))
          + (select count(*)::int from public.debate_email_opt_outs), 0, 'or with the account');

-- ---------- who can do what ----------
select ok(not has_function_privilege(r, f, 'execute'), r || ' cannot run ' || f)
from unnest(array['anon', 'authenticated']) r,
     unnest(array['public.queue_debate_reminders()', 'public.claim_debate_reminders()', 'public.finish_debate_reminder(uuid,text)',
                  'public.debate_reminders_tick()']) f;
select ok(not has_table_privilege(r, t, 'select,insert,update,delete'), r || ' cannot touch ' || t)
from unnest(array['anon', 'authenticated']) r,
     unnest(array['public.debate_reminders', 'public.debate_email_opt_outs', 'public.debate_reminders_due']) t;
select ok(has_function_privilege('service_role', f, 'execute'), 'the sender can run ' || f)
from unnest(array['public.claim_debate_reminders()', 'public.finish_debate_reminder(uuid,text)']) f;
select ok(not has_function_privilege('anon', f, 'execute'), 'signed-out people cannot run ' || f)
from unnest(array['public.set_debate_emails(boolean)', 'public.my_debate_emails()', 'public.reminder_health()']) f;

select * from finish();
rollback;
