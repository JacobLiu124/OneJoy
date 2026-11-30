-- Close a gap in the hardening migration: functions added since then were executable by PUBLIC (so by
-- signed-out visitors too). Each one checks the caller and refuses anonymous use, so nothing leaked,
-- but access should be denied by default rather than rely on those checks.
--
-- Why it happened: `alter default privileges in schema public revoke execute on functions from
-- public` cannot remove Postgres's built-in grant of EXECUTE to PUBLIC; schema-level defaults only
-- add to the global ones. Revoking it globally (no IN SCHEMA) does.

revoke execute on function public.change_username(text) from public, anon;
revoke execute on function public.friends_read_today() from public, anon;
revoke execute on function public.review_denomination(uuid, boolean) from public, anon;
revoke execute on function public.set_chapters_read(text, int[], boolean) from public, anon;
revoke execute on function public.set_denomination(text, text) from public, anon;
revoke execute on function public.undo_check_in() from public, anon;

grant execute on function public.change_username(text) to authenticated;
grant execute on function public.friends_read_today() to authenticated;
grant execute on function public.review_denomination(uuid, boolean) to authenticated;
grant execute on function public.set_chapters_read(text, int[], boolean) to authenticated;
grant execute on function public.set_denomination(text, text) to authenticated;
grant execute on function public.undo_check_in() to authenticated;

-- Future functions created by this role start with no PUBLIC execute; grant what each one needs.
alter default privileges revoke execute on functions from public;
