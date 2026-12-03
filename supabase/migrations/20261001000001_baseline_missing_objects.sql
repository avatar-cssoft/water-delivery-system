-- BASELINE: OBJECTS THE LATER MIGRATIONS ASSUME BUT NEVER CREATE (audit DATA-01)
--
-- Apply after 20261001000000_baseline_schema.sql. Idempotent and non-destructive: on
-- the live database every statement is a no-op if the object already exists.
--
--   public.addresses            altered by 20261125220000 and given policies by
--                               20261201100000, but never created by any migration
--   profiles.department         used by 20261125230000 and 20261201100000
--   orders.cancellation_reason  read by src/lib/orders.ts and DriverDeliveries.tsx
--   orders.order_reference      also added (if not exists) by 20261130100000
--
-- NOT created here on purpose: addresses.delivery_latitude / delivery_longitude /
-- delivery_instructions and the address_delivery_point constraint. 20261125220000
-- adds them with an unguarded ALTER TABLE, so adding them here would make a fresh
-- `supabase db reset` fail at that migration.
--
-- Columns were inferred from src/pages/users/AddressLogbook.tsx,
-- src/pages/customer/Checkout.tsx and src/lib/validation/address.ts. If the live
-- table differs, the live table wins: compare with supabase/scripts/audit_live_policies.sql.
begin;

create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  recipient_name text not null,
  phone text not null,
  label text,
  address_line text not null,
  barangay text not null,
  city text not null,
  province text not null,
  postal_code text,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists addresses_user_id_idx on public.addresses (user_id);

alter table public.profiles
  add column if not exists department text;

alter table public.orders
  add column if not exists cancellation_reason text,
  add column if not exists order_reference text;

commit;
