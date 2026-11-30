-- "Undo Today's Read" (#44): today's check-in can be undone at any time that day, not only in the
-- first 10 minutes. Only today's check-in can be undone; earlier days stay as they are.
create or replace function public.undo_check_in() returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_can_write();
begin
  delete from public.check_ins where user_id = uid and local_date = public.user_today(uid);
  if not found then raise exception 'not_checked_in'; end if;
end $$;
