begin;
select plan(6);

select tests.create_user('ann@test.local', 'ann');
-- An established account, so new-account slow mode doesn't limit the global posts below.
update public.profiles set created_at = now() - interval '10 days';
select tests.act_as(tests.uid('ann'));
select public.check_in();

-- Without a reading reference, the post is about today's scheduled chapter (as before).
select is(
  (select reference from public.create_reading_post('{}', true, 'on the chapter', null, null)),
  (select label from public.reading_schedule where day = (now() at time zone 'UTC')::date),
  'no reading reference: the post is about today''s chapter');

-- "I read today" counts anything, so a reflection can name what was read.
select is(
  (select reference from public.create_reading_post('{}', true, 'read a psalm instead', null, null, 'Psalm 23')),
  'Psalm 23',
  'a reading reference replaces the chapter');

select is(
  (select reference from public.create_reading_post('{}', true, 'blank means the chapter', null, null, '   ')),
  (select label from public.reading_schedule where day = (now() at time zone 'UTC')::date),
  'a blank reading reference falls back to the chapter');

select throws_ok(
  $$ select public.create_reading_post('{}', true, 'x', null, null, repeat('a', 61)) $$,
  'P0001', 'reference_too_long', 'reading references are at most 60 characters');

-- On a day with no scheduled chapter, naming what you read is enough to post.
reset role;
delete from public.reading_schedule where day = public.user_today(tests.uid('ann'));
select tests.act_as(tests.uid('ann'));
select is(
  (select reference from public.create_reading_post('{}', true, 'free day', null, null, 'Romans 8')),
  'Romans 8',
  'with no chapter scheduled, a reading reference still works');
select throws_ok(
  $$ select public.create_reading_post('{}', true, 'x', null, null) $$,
  'P0001', 'no_reference', 'with no chapter scheduled, the post must say what was read');

select * from finish();
rollback;
