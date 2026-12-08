begin;
select plan(26);

-- Supabase's advisors: locked search_path, an index for every foreign key they named, and RLS policies
-- that look up auth.uid() once per query instead of once per row.

select has_index('public', 'blocks', 'blocks_blocked_id_idx', array['blocked_id']);
select has_index('public', 'comments', 'comments_removed_by_idx', array['removed_by']);
select has_index('public', 'group_invites', 'group_invites_created_by_idx', array['created_by']);
select has_index('public', 'group_invites', 'group_invites_group_id_idx', array['group_id']);
select has_index('public', 'groups', 'groups_owner_id_idx', array['owner_id']);
select has_index('public', 'moderation_actions', 'moderation_actions_actor_id_idx', array['actor_id']);
select has_index('public', 'moderation_actions', 'moderation_actions_target_user_id_idx', array['target_user_id']);
select has_index('public', 'notices', 'notices_user_id_idx', array['user_id']);
select has_index('public', 'posts', 'posts_removed_by_idx', array['removed_by']);
select has_index('public', 'reactions', 'reactions_user_id_idx', array['user_id']);
select has_index('public', 'reports', 'reports_comment_id_idx', array['comment_id']);
select has_index('public', 'reports', 'reports_post_id_idx', array['post_id']);
select has_index('public', 'reports', 'reports_reporter_id_idx', array['reporter_id']);
select has_index('public', 'reports', 'reports_resolved_by_idx', array['resolved_by']);
select has_index('public', 'reports', 'reports_target_user_id_idx', array['target_user_id']);

select ok((select 'search_path=""' = any(proconfig) from pg_proc where oid = 'public.week_start(date)'::regprocedure),
  'week_start has a fixed, empty search_path');
select ok((select 'search_path=""' = any(proconfig) from pg_proc where oid = 'public.is_valid_timezone(text)'::regprocedure),
  'is_valid_timezone has a fixed, empty search_path');
select is(public.week_start('2026-12-10'), '2026-12-07'::date, 'week_start still finds Monday');
select ok(public.is_valid_timezone('Australia/Sydney'), 'is_valid_timezone accepts a real zone');
select ok(not public.is_valid_timezone('Nowhere/X'), 'is_valid_timezone rejects a made-up one');

select ok((select qual ~* '\(\s*SELECT auth\.uid\(\)' from pg_policies where tablename = 'goal_history' and policyname = 'own goal history'), 'goal_history policy wraps auth.uid()');
select ok((select qual ~* '\(\s*SELECT auth\.uid\(\)' from pg_policies where tablename = 'check_ins' and policyname = 'own check-ins'), 'check_ins policy wraps auth.uid()');
select ok((select qual ~* '\(\s*SELECT auth\.uid\(\)' from pg_policies where tablename = 'blocks' and policyname = 'own blocks'), 'blocks policy wraps auth.uid()');
select ok((select qual ~* '\(\s*SELECT auth\.uid\(\)' from pg_policies where tablename = 'notices' and policyname = 'own notices'), 'notices policy wraps auth.uid()');
select ok((select qual ~* '\(\s*SELECT auth\.uid\(\)' from pg_policies where tablename = 'global_shares' and policyname = 'see your own global shares'), 'global_shares policy wraps auth.uid()');
select ok((select qual ~* '\(\s*SELECT auth\.uid\(\)' and with_check ~* '\(\s*SELECT auth\.uid\(\)' and qual ~* 'am_demo'
           from pg_policies where tablename = 'profiles' and policyname = 'users update own profile'),
  'profiles update policy wraps auth.uid() and still blocks the demo account');

select * from finish();
rollback;
