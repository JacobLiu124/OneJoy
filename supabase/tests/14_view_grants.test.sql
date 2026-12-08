begin;
select plan(6);

-- The feed views are read-only. Signed-in users may only SELECT from them; signed-out users get nothing.
-- (Supabase's default privileges grant everything on new views, so each view must be tidied explicitly.)

select table_privs_are('public', 'feed_posts', 'authenticated', array['SELECT'],
  'signed-in users can only read feed_posts');
select table_privs_are('public', 'feed_comments', 'authenticated', array['SELECT'],
  'signed-in users can only read feed_comments');
select table_privs_are('public', 'feed_posts', 'anon', array[]::text[],
  'signed-out users have no rights on feed_posts');
select table_privs_are('public', 'feed_comments', 'anon', array[]::text[],
  'signed-out users have no rights on feed_comments');

-- Reading still works for a signed-in user.
set local role authenticated;
select lives_ok('select count(*) from public.feed_posts', 'a signed-in user can still read feed_posts');
select lives_ok('select count(*) from public.feed_comments', 'a signed-in user can still read feed_comments');
reset role;

select * from finish();
rollback;
