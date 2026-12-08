-- The feed views are read-only. Supabase's default privileges grant every right on a new view to
-- `authenticated`, and earlier migrations only added SELECT on top, so INSERT/UPDATE/DELETE/TRUNCATE/
-- REFERENCES/TRIGGER were left behind. The views can't be written through, so nothing changes in
-- practice; this just leaves the rights matching what the views are for.
-- If either view is ever re-created, repeat these two lines for it.
revoke all on public.feed_posts, public.feed_comments from authenticated, anon;
grant select on public.feed_posts, public.feed_comments to authenticated;
