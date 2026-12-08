-- Fixes for Supabase's security and performance advisors (#69, #70). No behaviour changes.

-- ---------- locked search_path (security advisor: function_search_path_mutable) ----------
alter function public.week_start(date) set search_path = '';

create or replace function public.is_valid_timezone(tz text) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from pg_catalog.pg_timezone_names where name = tz)
$$;

-- ---------- an index for every foreign key the advisor named (unindexed_foreign_keys) ----------
create index if not exists blocks_blocked_id_idx on public.blocks (blocked_id);
create index if not exists comments_removed_by_idx on public.comments (removed_by);
create index if not exists group_invites_created_by_idx on public.group_invites (created_by);
create index if not exists group_invites_group_id_idx on public.group_invites (group_id);
create index if not exists groups_owner_id_idx on public.groups (owner_id);
create index if not exists moderation_actions_actor_id_idx on public.moderation_actions (actor_id);
create index if not exists moderation_actions_target_user_id_idx on public.moderation_actions (target_user_id);
create index if not exists notices_user_id_idx on public.notices (user_id);
create index if not exists posts_removed_by_idx on public.posts (removed_by);
create index if not exists reactions_user_id_idx on public.reactions (user_id);
create index if not exists reports_comment_id_idx on public.reports (comment_id);
create index if not exists reports_post_id_idx on public.reports (post_id);
create index if not exists reports_reporter_id_idx on public.reports (reporter_id);
create index if not exists reports_resolved_by_idx on public.reports (resolved_by);
create index if not exists reports_target_user_id_idx on public.reports (target_user_id);

-- ---------- auth.uid() once per query, not per row (auth_rls_initplan) ----------
-- Same commands, roles and meaning as before; only the auth.uid() calls are wrapped in a subselect.
drop policy "own goal history" on public.goal_history;
create policy "own goal history" on public.goal_history
  for select to authenticated using (user_id = (select auth.uid()));

drop policy "own check-ins" on public.check_ins;
create policy "own check-ins" on public.check_ins
  for select to authenticated using (user_id = (select auth.uid()));

drop policy "own blocks" on public.blocks;
create policy "own blocks" on public.blocks
  for select to authenticated using (blocker_id = (select auth.uid()));

drop policy "own notices" on public.notices;
create policy "own notices" on public.notices
  for select to authenticated using (user_id = (select auth.uid()));

drop policy "see your own global shares" on public.global_shares;
create policy "see your own global shares" on public.global_shares
  for select to authenticated using (user_id = (select auth.uid()));

drop policy "users update own profile" on public.profiles;
create policy "users update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and not public.am_demo())
  with check (id = (select auth.uid()));
