begin;
select plan(31);

select tests.create_user('ann@test.local', 'ann');
select tests.create_user('bob@test.local', 'bob');
select tests.create_user('admin@test.local', 'admin');
update public.profiles set is_site_admin = true where id = tests.uid('admin');

-- ---------- the books ----------
select is((select count(*)::int from public.bible_books), 66, 'all 66 books');
select is((select sum(chapters)::int from public.bible_books), 1189, '1,189 chapters');
select is((select count(*)::int from public.bible_books where testament = 'new'), 27, '27 New Testament books');

-- ---------- bio ----------
select tests.act_as(tests.uid('ann'));
select lives_ok($$ update public.profiles set bio = 'Reading through John with my church.' where id = auth.uid() $$,
  'can set a short bio');
select throws_ok($$ update public.profiles set bio = repeat('a', 151) where id = auth.uid() $$,
  '23514', null, 'a bio is at most 150 characters');

-- ---------- username changes ----------
select is(public.change_username('Ann_Reads'), 'ann_reads', 'first change works, lowercased');
select ok((select username_changed_at is not null from public.profiles where id = auth.uid()), 'change time recorded');
select throws_ok($$ select public.change_username('ann_again') $$, 'P0001', 'username_cooldown',
  'a second change within 30 days is refused');
select is(public.change_username('ann_reads'), 'ann_reads', 'keeping the same name is not a change');
reset role;
update public.profiles set username_changed_at = now() - interval '31 days' where id = tests.uid('ann');
select tests.act_as(tests.uid('ann'));
select throws_ok(format('select public.change_username(%L)', (select username from public.profiles where id = tests.uid('bob'))),
  'P0001', 'username_taken', 'cannot take a used name');
select throws_ok($$ select public.change_username('no spaces!') $$, 'P0001', 'invalid_username', 'name rules apply');
select is(public.change_username('ann2'), 'ann2', 'after 30 days a change works again');
select ok(public.username_available('ann_reads'), 'the old name is free straight away');
select throws_ok($$ update public.profiles set username = 'sneaky' where id = auth.uid() $$, '42501', null,
  'usernames only change through change_username');

-- ---------- the shelf ----------
select lives_ok($$ select public.set_chapters_read('John', array[1, 2, 3], true) $$, 'mark chapters read');
select lives_ok($$ select public.set_chapters_read('John', array[2, 3], true) $$, 'marking again is harmless');
select is((select count(*)::int from public.chapters_read where book = 'John'), 3, 'three chapters of John');
select lives_ok($$ select public.set_chapters_read('John', array[3], false) $$, 'unmark a chapter');
select is((select count(*)::int from public.chapters_read where book = 'John'), 2, 'two chapters left');
select throws_ok($$ select public.set_chapters_read('John', array[22], true) $$, 'P0001', 'invalid_chapter',
  'John has 21 chapters');
select throws_ok($$ select public.set_chapters_read('Tobit', array[1], true) $$, 'P0001', 'unknown_book',
  'only the 66 books');
reset role;
select tests.act_as(tests.uid('bob'));
select is((select count(*)::int from public.chapters_read), 0, 'others cannot see your shelf');

-- ---------- denominations ----------
select throws_ok($$ update public.profiles set denomination = 'baptist' where id = auth.uid() $$, '42501', null,
  'denominations only change through set_denomination');
select is(public.set_denomination('other_protestant', 'presbyterian church in america (pca)'), 'saved',
  'a listed denomination is saved straight away');
select is((select denomination_detail from public.profiles where id = auth.uid()),
  'Presbyterian Church in America (PCA)', 'saved with the list''s spelling');
select is(public.set_denomination('other_protestant', 'Free Church of Bob'), 'pending',
  'an unlisted name goes for review');
select is((select denomination_detail from public.profiles where id = auth.uid()), null,
  'nothing shows until it is approved');
reset role;
select is((select count(*)::int from public.notices
  where user_id = tests.uid('admin') and message like '%Free Church of Bob%'), 1, 'site admins get a notice');

select tests.act_as(tests.uid('ann'));
select throws_ok(
  $$ select public.review_denomination((select id from public.denomination_requests where user_id = tests.uid('bob') and status = 'pending'), true) $$,
  'P0001', 'forbidden', 'only site admins review');

reset role;
select tests.act_as(tests.uid('admin'));
select public.review_denomination((select id from public.denomination_requests where user_id = tests.uid('bob') and status = 'pending'), true);
reset role;
select ok(
  (select denomination_detail = 'Free Church of Bob' from public.profiles where id = tests.uid('bob'))
  and exists (select 1 from public.protestant_denominations where name = 'Free Church of Bob')
  and exists (select 1 from public.notices where user_id = tests.uid('bob') and message like '%approved%'),
  'approving shows it on the profile, adds it to the list and tells the person');

select tests.act_as(tests.uid('bob'));
select is(public.set_denomination('', null), 'saved', 'a blank choice means prefer not to say');
reset role;

select * from finish();
rollback;
