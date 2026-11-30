-- ROW LEVEL SECURITY FOR PERSONAL DATA (audit SEC-1, SEC-1.2, SEC-1.3, FN-3.9)
--
-- Until now only products and delivery_positions had RLS in the repo. This puts
-- explicit, reviewable policies on profiles, orders, order_items, deliveries and
-- addresses. Review before applying: it changes who can read what.
--
-- Roles in public.profiles.role: 'user' / 'customer' (shoppers), 'employee'
-- (department 'Management' = office staff, 'Delivery' = riders), 'rider'
-- (legacy rider role), 'admin'.
--
--   customers  read and edit only their own rows; orders are created ONLY through
--              place_customer_order and are never directly insertable or updatable
--   office     admin and Management employees read every order; they change order
--              status and payment status. Only admins assign riders or delete rows
--   riders     read only deliveries assigned to them and the orders on them. They do
--              NOT read customer profiles (no phone number, no surname); rider
--              status changes and location go through the existing RPCs
--
-- Helper functions are security definer with an empty search_path, so a policy on
-- profiles can ask "who is the caller?" without triggering profiles' own policies.
begin;

-- 1. HELPERS ---------------------------------------------------------------------

create or replace function public.current_profile_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = (select auth.uid());
$$;

-- Admins, plus employees in the Management department.
create or replace function public.is_office_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and (p.role = 'admin' or (p.role = 'employee' and p.department = 'Management'))
  );
$$;

-- Riders: Delivery employees, and the legacy 'rider' role.
create or replace function public.is_rider()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and (p.role = 'rider' or (p.role = 'employee' and p.department = 'Delivery'))
  );
$$;

create or replace function public.is_assigned_rider(target_order_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.deliveries d
    where d.order_id = target_order_id and d.employee_id = (select auth.uid())
  );
$$;

create or replace function public.owns_order(target_order_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.orders o
    where o.id = target_order_id and o.user_id = (select auth.uid())
  );
$$;

revoke all on function public.current_profile_role() from public, anon;
revoke all on function public.is_office_staff() from public, anon;
revoke all on function public.is_rider() from public, anon;
revoke all on function public.is_assigned_rider(bigint) from public, anon;
revoke all on function public.owns_order(bigint) from public, anon;
grant execute on function public.current_profile_role() to authenticated;
grant execute on function public.is_office_staff() to authenticated;
grant execute on function public.is_rider() to authenticated;
grant execute on function public.is_assigned_rider(bigint) to authenticated;
grant execute on function public.owns_order(bigint) to authenticated;

-- 2. TABLE PRIVILEGES: nothing for anon; authenticated is narrowed by the policies -

revoke all on public.profiles, public.orders, public.order_items, public.deliveries, public.addresses
  from anon;
revoke insert on public.orders from authenticated;
revoke insert, update on public.order_items from authenticated;

-- 3. PROFILES ----------------------------------------------------------------------

alter table public.profiles enable row level security;

drop policy if exists "Profiles: read own" on public.profiles;
create policy "Profiles: read own"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists "Profiles: admins read all" on public.profiles;
create policy "Profiles: admins read all"
  on public.profiles for select to authenticated
  using ((select public.is_admin()));

-- Office staff see customer names for the orders list, never other staff's details.
drop policy if exists "Profiles: office staff read customers" on public.profiles;
create policy "Profiles: office staff read customers"
  on public.profiles for select to authenticated
  using (role in ('user', 'customer') and (select public.is_office_staff()));

-- Role and department are protected by triggers below, not by this policy.
drop policy if exists "Profiles: update own" on public.profiles;
create policy "Profiles: update own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "Profiles: admins update" on public.profiles;
create policy "Profiles: admins update"
  on public.profiles for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Profiles: admins delete employees" on public.profiles;
create policy "Profiles: admins delete employees"
  on public.profiles for delete to authenticated
  using (role in ('employee', 'rider') and (select public.is_admin()));

-- No INSERT policy: profiles are created by the signup trigger and by the trusted
-- create-employee function (service role), never by the browser.

-- Role escalation. guard_profile_role (earlier migration) blocks role changes by
-- non-admins. This adds the same protection for department, and makes sure a new
-- profile can only become something other than 'user' through the employee path,
-- whatever a signup puts in raw_user_meta_data.
create or replace function public.guard_profile_department()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') and not public.is_admin()
     and new.department is distinct from old.department then
    raise exception 'Only admins can change departments.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_profile_department on public.profiles;
create trigger guard_profile_department
  before update on public.profiles
  for each row execute function public.guard_profile_department();

-- Runs before guard_profile_role (triggers fire in name order). Whatever the signup
-- trigger copied from user metadata, a profile starts as 'user' unless the auth
-- account was created by the trusted employee function (app_metadata, which the
-- browser cannot write). Admins are promoted afterwards from the dashboard.
create or replace function public.aa_enforce_new_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from 'user' and not exists (
    select 1 from auth.users u
    where u.id = new.id and u.raw_app_meta_data->>'account_type' = 'employee'
  ) then
    new.role := 'user';
  end if;
  return new;
end;
$$;
revoke all on function public.aa_enforce_new_profile_role() from public, anon, authenticated;

drop trigger if exists aa_enforce_new_profile_role on public.profiles;
create trigger aa_enforce_new_profile_role
  before insert on public.profiles
  for each row execute function public.aa_enforce_new_profile_role();

-- 4. ORDERS ------------------------------------------------------------------------

alter table public.orders enable row level security;

drop policy if exists "Orders: customers read own" on public.orders;
create policy "Orders: customers read own"
  on public.orders for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Orders: office staff read all" on public.orders;
create policy "Orders: office staff read all"
  on public.orders for select to authenticated
  using ((select public.is_office_staff()));

drop policy if exists "Orders: riders read assigned" on public.orders;
create policy "Orders: riders read assigned"
  on public.orders for select to authenticated
  using ((select public.is_assigned_rider(id)));

drop policy if exists "Orders: office staff update" on public.orders;
create policy "Orders: office staff update"
  on public.orders for update to authenticated
  using ((select public.is_office_staff()))
  with check ((select public.is_office_staff()));

drop policy if exists "Orders: admins delete" on public.orders;
create policy "Orders: admins delete"
  on public.orders for delete to authenticated
  using ((select public.is_admin()));

-- Even staff cannot rewrite who an order belongs to or what it costs (only admins can
-- repair data). Status and payment status stay editable. SECURITY INVOKER on purpose:
-- the RPCs run as the function owner and are not affected.
create or replace function public.guard_order_columns()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') and not public.is_admin() then
    if new.user_id is distinct from old.user_id
       or new.total_amount is distinct from old.total_amount
       or new.delivery_address is distinct from old.delivery_address then
      raise exception 'Order owner, total and address cannot be changed.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_order_columns on public.orders;
create trigger guard_order_columns
  before update on public.orders
  for each row execute function public.guard_order_columns();

-- 5. ORDER ITEMS -------------------------------------------------------------------

alter table public.order_items enable row level security;

drop policy if exists "Order items: customers read own" on public.order_items;
create policy "Order items: customers read own"
  on public.order_items for select to authenticated
  using ((select public.owns_order(order_id)));

drop policy if exists "Order items: office staff read" on public.order_items;
create policy "Order items: office staff read"
  on public.order_items for select to authenticated
  using ((select public.is_office_staff()));

drop policy if exists "Order items: riders read assigned" on public.order_items;
create policy "Order items: riders read assigned"
  on public.order_items for select to authenticated
  using ((select public.is_assigned_rider(order_id)));

-- No write policies: items are written by place_customer_order only. Deleting an
-- order still removes its items through the foreign key cascade.

-- FN-3.9: deleting a product must not erase order history lines.
alter table public.order_items drop constraint if exists order_items_product_id_fkey;
alter table public.order_items
  add constraint order_items_product_id_fkey
  foreign key (product_id) references public.products(id) on delete restrict;

-- 6. DELIVERIES --------------------------------------------------------------------

alter table public.deliveries enable row level security;

drop policy if exists "Deliveries: office staff read" on public.deliveries;
create policy "Deliveries: office staff read"
  on public.deliveries for select to authenticated
  using ((select public.is_office_staff()));

drop policy if exists "Deliveries: riders read own" on public.deliveries;
create policy "Deliveries: riders read own"
  on public.deliveries for select to authenticated
  using (employee_id = (select auth.uid()));

-- Assigning, reassigning and removing riders is an admin job (admin Orders page).
drop policy if exists "Deliveries: admins insert" on public.deliveries;
create policy "Deliveries: admins insert"
  on public.deliveries for insert to authenticated
  with check ((select public.is_admin()));

drop policy if exists "Deliveries: admins update" on public.deliveries;
create policy "Deliveries: admins update"
  on public.deliveries for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Deliveries: admins delete" on public.deliveries;
create policy "Deliveries: admins delete"
  on public.deliveries for delete to authenticated
  using ((select public.is_admin()));

-- 7. ADDRESSES ---------------------------------------------------------------------

alter table public.addresses enable row level security;

drop policy if exists "Addresses: read own" on public.addresses;
create policy "Addresses: read own"
  on public.addresses for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Addresses: insert own" on public.addresses;
create policy "Addresses: insert own"
  on public.addresses for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Addresses: update own" on public.addresses;
create policy "Addresses: update own"
  on public.addresses for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Addresses: delete own" on public.addresses;
create policy "Addresses: delete own"
  on public.addresses for delete to authenticated
  using (user_id = (select auth.uid()));

-- 8. DELIVERY POSITIONS: confirm (already on, with no direct access) ---------------
-- Positions are read through get_delivery_position and written through
-- publish_delivery_position, both security definer with their own checks.

alter table public.delivery_positions enable row level security;
revoke all on public.delivery_positions from public, anon, authenticated;

commit;
