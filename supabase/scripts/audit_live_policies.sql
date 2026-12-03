-- READ-ONLY AUDIT OF THE LIVE DATABASE (audit DATA-02)
--
-- Paste into the Supabase SQL Editor and run each block. It only reads catalog views:
-- nothing here creates, changes or deletes anything. Compare the output with the
-- expected list in docs/database-runbook.md. Save the results somewhere before applying
-- any new migration.

-- 1. EVERY POLICY ON public AND storage ------------------------------------------------
-- Permissive policies on one table combine with OR, so a policy that is not in the repo
-- can widen access. Anything not in the runbook's expected list needs an owner.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, cmd, policyname;

-- 2. ROW LEVEL SECURITY STATUS PER TABLE -----------------------------------------------
-- Every public table holding personal or financial data should show rls_enabled = true.
select n.nspname as schema, c.relname as table_name,
       c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('r', 'p') and n.nspname = 'public'
order by c.relname;

-- Tables with RLS enabled but no policy at all (nobody but the owner can use them).
select c.relname as table_name
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('r', 'p') and n.nspname = 'public' and c.relrowsecurity
  and not exists (select 1 from pg_policies p where p.schemaname = n.nspname and p.tablename = c.relname);

-- 3. SECURITY DEFINER FUNCTIONS WITHOUT A PINNED search_path ---------------------------
-- Should return no rows. A definer function without search_path = '' can be hijacked.
select n.nspname as schema, p.proname as function_name,
       pg_get_function_identity_arguments(p.oid) as arguments, p.proconfig
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef
  and not exists (
    select 1 from unnest(coalesce(p.proconfig, '{}'::text[])) as setting
    where setting like 'search_path=%'
  )
order by p.proname;

-- All SECURITY DEFINER functions, for comparison with the repo.
select p.proname as function_name, pg_get_function_identity_arguments(p.oid) as arguments,
       pg_get_userbyid(p.proowner) as owner, p.proconfig
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef
order by p.proname;

-- 4. WHAT ANON CAN DO -------------------------------------------------------------------
-- Table privileges granted to anon on public.
select table_schema, table_name, privilege_type
from information_schema.role_table_grants
where grantee = 'anon' and table_schema = 'public'
order by table_name, privilege_type;

-- Functions anon (or PUBLIC) can execute.
select n.nspname as schema, p.proname as function_name,
       pg_get_function_identity_arguments(p.oid) as arguments
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and (has_function_privilege('anon', p.oid, 'execute'))
order by p.proname;

-- 5. TRIGGERS ON THE CORE TABLES --------------------------------------------------------
select event_object_table as table_name, trigger_name, action_timing, event_manipulation
from information_schema.triggers
where event_object_schema = 'public'
order by event_object_table, trigger_name;

-- 6. CURRENT STATUS VALUES (check before the orders_status_valid constraint) -------------
select 'orders' as tbl, status, count(*) from public.orders group by status
union all
select 'deliveries', status, count(*) from public.deliveries group by status
order by 1, 2;

-- 7. MIGRATION HISTORY -------------------------------------------------------------------
-- Which versions the live project believes it has applied. Compare with
-- supabase/migrations/. See docs/database-runbook.md for `supabase migration repair`.
select version, name
from supabase_migrations.schema_migrations
order by version;

-- 8. RPCs THE APP CALLS THAT THE REPO DOES NOT DEFINE -------------------------------------
-- Expect rows for each. If any is missing, the driver screen is broken in that database.
select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and proname in ('cancel_rider_delivery', 'get_returned_containers', 'record_returned_containers')
order by proname;
