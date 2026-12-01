begin;
select plan(4);

select tests.create_user('ann@test.local', 'ann');
-- An established account, so new-account slow mode doesn't limit the posts below.
update public.profiles set created_at = now() - interval '10 days';
select tests.act_as(tests.uid('ann'));
select public.create_group('Open Psalms', '', '', 'public', null);
reset role;
update public.group_members set joined_at = now() - interval '10 days';
select tests.act_as(tests.uid('ann'));
select public.check_in();

-- There's no shared chapter any more: every reading post says what was read.
select is(
  (select reference from public.create_reading_post(
     array[(select id from public.groups where name = 'Open Psalms')], false, 'read a psalm', null, null, 'Psalm 23')),
  'Psalm 23',
  'the post is about what you read');

select throws_ok(
  $$ select public.create_reading_post('{}', true, 'x', null, null) $$,
  'P0001', 'no_reference', 'without a reading reference the post is refused');

select throws_ok(
  $$ select public.create_reading_post('{}', true, 'x', null, null, '   ') $$,
  'P0001', 'no_reference', 'a blank reading reference is refused');

select throws_ok(
  $$ select public.create_reading_post('{}', true, 'x', null, null, repeat('a', 61)) $$,
  'P0001', 'reference_too_long', 'reading references are at most 60 characters');

select * from finish();
rollback;
