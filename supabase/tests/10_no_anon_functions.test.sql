begin;
select plan(2);

-- Signed-out visitors can call exactly one database function: username_available, which the sign-up
-- page uses. Anything else must be granted to signed-in users only. This guards every function,
-- including ones added in future migrations (which Postgres would otherwise open to PUBLIC).
select is(
  (select coalesce(array_agg(p.proname::text order by p.proname), '{}')
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')),
  array['username_available'],
  'signed-out visitors can only call username_available');

select is(
  (select coalesce(array_agg(p.proname::text order by p.proname), '{}')
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proacl::text like '%{=X%' or (n.nspname = 'public' and p.proacl::text like '%,=X%')),
  '{}'::text[],
  'no function is executable by PUBLIC');

select * from finish();
rollback;
