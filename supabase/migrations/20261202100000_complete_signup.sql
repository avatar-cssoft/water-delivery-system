-- Email-first registration (Register -> emailed link -> /get-started).
-- The verified user adds their name on Get Started, which calls complete_signup.
-- Browsers have no INSERT policy on profiles (see 20261201100000_row_level_security.sql),
-- so the profile is created here, as a security definer, for the caller only.
--
-- If the live project already has a complete_signup, compare it with this one before
-- applying: this file replaces it.

-- New customers add a phone and address later (Account, Address Logbook, checkout).
alter table public.profiles
  alter column phone drop not null,
  alter column address drop not null;

create or replace function public.complete_signup(
  p_first_name text,
  p_last_name text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  first_name text := btrim(p_first_name);
  last_name text := btrim(p_last_name);
begin
  if caller is null or not exists (
    select 1 from auth.users u
    where u.id = caller and u.email_confirmed_at is not null
  ) then
    raise exception 'Verify your email before completing signup.' using errcode = '42501';
  end if;

  if first_name is null or first_name = '' or pg_catalog.length(first_name) > 50
     or last_name is null or last_name = '' or pg_catalog.length(last_name) > 50 then
    raise exception 'A first and last name of up to 50 characters are required.' using errcode = '22023';
  end if;

  -- The role is always 'user' (aa_enforce_new_profile_role also enforces it), and an
  -- existing profile only gets its name updated, never its role or department.
  insert into public.profiles (id, first_name, last_name, role)
  values (caller, first_name, last_name, 'user')
  on conflict (id) do update
    set first_name = excluded.first_name,
        last_name = excluded.last_name;
end;
$$;

revoke all on function public.complete_signup(text, text) from public, anon;
grant execute on function public.complete_signup(text, text) to authenticated;
