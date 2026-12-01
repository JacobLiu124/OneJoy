begin;
select plan(11);

-- Log Read: today's check-in remembers what you read; one Global thread post a day.
select tests.create_user('ann@test.local', 'ann');
-- An established account, so new-account slow mode doesn't limit the posts below.
update public.profiles set created_at = now() - interval '10 days';
select tests.act_as(tests.uid('ann'));
select public.create_group('Open Psalms', '', '', 'public', null);
reset role;
update public.group_members set joined_at = now() - interval '10 days';
-- Yesterday's check-in and reading must never change.
insert into public.check_ins (user_id, local_date, reading)
values (tests.uid('ann'), public.user_today(tests.uid('ann')) - 1, 'Psalm 22');
select tests.act_as(tests.uid('ann'));

select throws_ok($$ select public.set_todays_reading('John 3') $$, 'P0001', 'not_checked_in',
  'naming a reading needs today''s check-in');

select public.check_in();
select public.set_todays_reading('  John 3  ');
select is((select reading from public.check_ins where local_date = (now() at time zone 'UTC')::date), 'John 3',
  'today''s reading is saved, trimmed');
select is((select reading from public.check_ins where local_date = (now() at time zone 'UTC')::date - 1), 'Psalm 22',
  'yesterday''s reading is untouched');

select public.set_todays_reading('');
select is((select reading from public.check_ins where local_date = (now() at time zone 'UTC')::date), null,
  'a blank reading clears it');

select throws_ok($$ select public.set_todays_reading(repeat('a', 61)) $$, 'P0001', 'reference_too_long',
  'readings are at most 60 characters');

select public.set_todays_reading('John 3');
select public.undo_check_in();
select is((select count(*)::int from public.check_ins where local_date = (now() at time zone 'UTC')::date), 0,
  'undo removes today''s check-in and its reading');

-- One Global thread post a day.
select public.check_in();
select lives_ok($$ select public.create_reading_post('{}', true, 'first', null, null, 'John 3') $$,
  'first global post of the day');
select throws_ok($$ select public.create_reading_post('{}', true, 'second', null, null, 'John 3') $$,
  'P0001', 'global_once_a_day', 'a second global post the same day is refused');
select public.delete_post((select id from public.feed_posts where author_id = auth.uid() and group_id is null));
select throws_ok($$ select public.create_reading_post('{}', true, 'again', null, null, 'John 3') $$,
  'P0001', 'global_once_a_day', 'deleting your global post does not free the slot');
select lives_ok(
  $$ select public.create_reading_post(array[(select id from public.groups where name = 'Open Psalms')],
       false, 'to my group', null, null, 'John 3') $$,
  'group posts are not limited by the global rule');
select is((select count(*)::int from public.global_shares where user_id = auth.uid()), 1,
  'you can see that you have shared globally today');

select * from finish();
rollback;
