begin;
select plan(13);

-- Scripture quotes (#2): passages live in the reflection as @ quotes; the typed scripture columns are gone.
select hasnt_column('public', 'posts', 'verse_ref', 'posts has no verse_ref');
select hasnt_column('public', 'posts', 'verse_text', 'posts has no verse_text');
select hasnt_column('public', 'feed_posts', 'verse_ref', 'feed_posts has no verse_ref');
select hasnt_column('public', 'feed_posts', 'verse_text', 'feed_posts has no verse_text');

select has_function('public', 'create_reading_post', array['uuid[]', 'boolean', 'text', 'text'],
  'create_reading_post takes destinations, body and what was read');
select hasnt_function('public', 'create_reading_post', array['uuid[]', 'boolean', 'text', 'text', 'text', 'text'],
  'the old create_reading_post with scripture fields is gone');
select has_function('public', 'edit_post', array['uuid', 'text', 'text'], 'edit_post takes id, title and body');
select hasnt_function('public', 'edit_post', array['uuid', 'text', 'text', 'text', 'text'],
  'the old edit_post with scripture fields is gone');

select ok((select convalidated from pg_constraint where conname = 'reading_shape'),
  'every reading post, old ones included, meets the reflection rule');

select tests.create_user('cal@test.local', 'cal');
update public.profiles set created_at = now() - interval '10 days';
select tests.act_as(tests.uid('cal'));
select public.check_in();

select throws_ok($$ select public.create_reading_post('{}', true, '  ', 'John 3') $$, '23514', null,
  'a reading post needs a reflection');
select lives_ok($$ select public.create_reading_post('{}', true, 'See @JHN.3.16', 'John 3') $$,
  'a reflection with a quote is saved');
select is((select body from public.feed_posts where author_id = tests.uid('cal')), 'See @JHN.3.16',
  'the quote is stored as written');
select throws_ok(
  format('select public.edit_post(%L, '''', '' '')', (select id from public.feed_posts where author_id = tests.uid('cal'))),
  '23514', null, 'editing can''t empty a reading post');

select * from finish();
rollback;
