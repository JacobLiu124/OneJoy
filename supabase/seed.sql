-- Local development and CI only: `supabase db reset` and `supabase start` run this, the live project never does.
update public.app_switches set is_on = true where name = 'debates';
-- Where the timer finds the function that sends reminder emails. Having this is what turns them on.
select vault.create_secret('http://api.supabase.internal:8000', 'project_url')
where not exists (select 1 from vault.secrets where name = 'project_url');
