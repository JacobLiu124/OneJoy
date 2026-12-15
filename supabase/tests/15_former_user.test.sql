begin;
select plan(18);

-- ann posts and comments in a public group, cat has blocked her, sol is alone in a group.
select tests.create_user('ann@test.local', 'ann');
select tests.create_user('bob@test.local', 'bob');
select tests.create_user('cat@test.local', 'cat');
select tests.create_user('sol@test.local', 'sol');
select tests.create_user('adm@test.local', 'adm');
update public.profiles set is_site_admin = true where id = tests.uid('adm');
update public.profiles set created_at = now() - interval '10 days';

select tests.act_as(tests.uid('bob'));
select public.create_group('Former Friends', '', '', 'public', null);
reset role;
create temp table ids on commit drop as
  select (select id from public.groups where name = 'Former Friends') as grp, tests.uid('ann') as old_id,
         tests.uid('bob') as bob, null::uuid as post, null::uuid as comment, null::uuid as bobs_post;
grant select on ids to authenticated;

select tests.act_as(tests.uid('ann'));
select public.join_public_group((select grp from ids));
reset role;
select tests.act_as(tests.uid('cat'));
select public.block_user(tests.uid('ann'));
reset role;
select tests.act_as(tests.uid('bob'));
select public.create_general_post((select grp from ids), 'Bob', 'a post by bob');
reset role;
update ids set bobs_post = (select id from public.posts where body = 'a post by bob');
select tests.act_as(tests.uid('ann'));
select public.create_general_post((select grp from ids), 'Ann', 'a post by ann');
select public.add_comment((select bobs_post from ids), 'a comment');
reset role;
update ids set post = (select id from public.posts where body = 'a post by ann'),
               comment = (select id from public.comments where body = 'a comment');

select tests.act_as(tests.uid('sol'));
select public.create_group('Just Me', '', '', 'public', null);
select public.create_general_post((select id from public.groups where name = 'Just Me'), 'Sol', 'only mine');
select public.delete_my_account();
reset role;
select is((select count(*)::int from public.groups where name = 'Just Me'), 0,
  'a group with nobody left still goes with its owner');
select is((select count(*)::int from public.posts where body = 'only mine'), 0, 'and so do its posts');

select tests.act_as(tests.uid('ann'));
select lives_ok($$ select public.delete_my_account() $$, 'ann can delete her account');
reset role;
select is((select count(*)::int from public.profiles where id = (select old_id from ids)), 0, 'her profile is gone');

select tests.act_as((select bob from ids));
select results_eq(
  $$ select author_display_name::text, author_username::text, author_id from public.feed_posts
     where id = (select post from ids) $$,
  $$ values ('Former user'::text, null::text, null::uuid) $$,
  'the post stays, without the name');
select results_eq(
  $$ select body::text, author_display_name::text, author_username::text, author_id from public.feed_comments
     where id = (select comment from ids) $$,
  $$ values ('a comment'::text, 'Former user'::text, null::text, null::uuid) $$,
  'the comment stays, without the name');
select lives_ok($$ select public.report_content((select post from ids), null, 'other', null) $$,
  'the post can still be reported');
select lives_ok($$ select public.report_content(null, (select comment from ids), 'other', null) $$,
  'the comment can still be reported');
reset role;

select tests.act_as(tests.uid('cat'));
select is((select count(*)::int from public.feed_posts where id = (select post from ids)), 0,
  'the post is still hidden from someone who blocked them');
select is((select count(*)::int from public.feed_comments where id = (select comment from ids)), 0,
  'the comment too');
select is((select count(*)::int from public.feed_posts where id = (select bobs_post from ids)), 1,
  'nobody else''s posts are hidden');
reset role;

select is((select array_agg(distinct target_username) from public.reports
           where post_id in (select post from ids union select bobs_post from ids)), array['Former user'],
  'reports name a former user');
select tests.act_as(tests.uid('adm'));
select lives_ok($$ select public.remove_post((select post from ids), 'x') $$, 'the post can still be removed');
select lives_ok($$ select public.remove_comment((select comment from ids), 'x') $$, 'the comment can still be removed');
reset role;

select is((select count(*)::int from public.posts where former_author_id = (select old_id from ids)), 0,
  'the old account id is not kept');

-- Deleting an account from the Supabase dashboard skips delete_my_account().
select lives_ok($$ delete from auth.users where id = (select bob from ids) $$, 'deleting from the dashboard works');
select is((select count(*)::int from public.posts where id = (select bobs_post from ids) and author_id is null), 1,
  'and keeps the post');

select ok(not has_table_privilege('authenticated', 'public.former_blocks', 'select')
      and not has_table_privilege('anon', 'public.former_blocks', 'select'),
  'clients cannot read former_blocks');

select * from finish();
rollback;
