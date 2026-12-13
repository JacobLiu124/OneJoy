-- Local development and CI only: `supabase db reset` and `supabase start` run this, the live project never does.
update public.app_switches set is_on = true where name = 'debates';
