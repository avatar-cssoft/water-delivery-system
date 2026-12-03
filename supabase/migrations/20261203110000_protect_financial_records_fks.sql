-- STOP ACCOUNT DELETION FROM CASCADING THROUGH FINANCIAL RECORDS (audit DATA-04)
--
-- Apply after 20261001000001_baseline_missing_objects.sql and 20261201100000. UNTESTED:
-- run it on a Supabase branch or local stack first (see docs/database-runbook.md).
--
-- Before: deleting a profile deleted its orders (orders.user_id CASCADE), deleting an
-- order deleted its lines (order_items.order_id CASCADE) and deleting a product deleted
-- order lines (order_items.product_id CASCADE in the legacy baseline; 20261201100000
-- already made that one RESTRICT, so it is only confirmed here).
--
-- After:
--   orders.user_id         ON DELETE SET NULL (column becomes nullable). Orders and
--                          payment records are retained when an account is deleted. The
--                          recipient_name, address and barangay snapshot stays on the
--                          order, so staff can still deliver and account for it. No
--                          customer can read an order with a NULL user_id (RLS compares
--                          user_id to auth.uid()); staff and admins still can.
--   order_items.order_id   ON DELETE RESTRICT. An order that has lines cannot be hard
--                          deleted. Use public.admin_delete_order (soft cancel) instead.
--   order_items.product_id ON DELETE RESTRICT. A product that was ever ordered cannot be
--                          deleted; unlist it (is_listed = false) instead.
--
-- Privacy / account deletion (20261201130000): there is no RPC that deletes users. A
-- customer files a request (request_account_deletion) and an admin completes it in the
-- dashboard by deleting the auth user. That delete now cascades to the profile,
-- addresses and the deletion request, and SETS NULL on orders.user_id, so it no longer
-- fails or wipes order history. Nothing in that migration needs to change. The Privacy
-- text in the app (PrivacyControls.tsx) still says orders "will be removed"; the owner
-- must decide whether to say orders are kept, in anonymised form, for accounting
-- (RA 10173 allows retention for legal obligations). Clearing recipient_name and
-- address on retained orders is a policy decision and is NOT done here.
--
-- Idempotent: each constraint is looked up in pg_catalog by column, and replaced only
-- when its delete rule differs from the one wanted.
begin;

alter table public.orders alter column user_id drop not null;

do $$
declare
  spec record;
  existing record;
  found_one boolean;
begin
  for spec in
    select * from (values
      ('orders',      'user_id',    'profiles',   'orders_user_id_fkey',          'n', 'set null'),
      ('order_items', 'order_id',   'orders',     'order_items_order_id_fkey',    'r', 'restrict'),
      ('order_items', 'product_id', 'products',   'order_items_product_id_fkey',  'r', 'restrict')
    ) as t(tbl, col, ref_tbl, new_name, want_type, want_clause)
  loop
    found_one := false;

    for existing in
      select con.conname, con.confdeltype
      from pg_catalog.pg_constraint con
      join pg_catalog.pg_attribute att
        on att.attrelid = con.conrelid and att.attnum = con.conkey[1]
      where con.conrelid = ('public.' || spec.tbl)::regclass
        and con.contype = 'f'
        and pg_catalog.array_length(con.conkey, 1) = 1
        and att.attname = spec.col
    loop
      found_one := true;
      if existing.confdeltype is distinct from spec.want_type::"char" then
        execute format('alter table public.%I drop constraint %I', spec.tbl, existing.conname);
        execute format(
          'alter table public.%I add constraint %I foreign key (%I) references public.%I(id) on delete %s not valid',
          spec.tbl, existing.conname, spec.col, spec.ref_tbl, spec.want_clause);
        execute format('alter table public.%I validate constraint %I', spec.tbl, existing.conname);
      end if;
    end loop;

    if not found_one then
      execute format(
        'alter table public.%I add constraint %I foreign key (%I) references public.%I(id) on delete %s not valid',
        spec.tbl, spec.new_name, spec.col, spec.ref_tbl, spec.want_clause);
      execute format('alter table public.%I validate constraint %I', spec.tbl, spec.new_name);
    end if;
  end loop;
end;
$$;

commit;
