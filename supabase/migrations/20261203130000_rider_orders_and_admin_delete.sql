-- RIDER ORDER READS (audit AUTHZ-04) AND ATOMIC ORDER REMOVAL (audit BUG-01), database side
--
-- Apply after 20261203120000_order_audit_and_staff_guard.sql. UNTESTED: run it on a
-- Supabase branch or local stack first (docs/database-runbook.md).
--
-- 1. public.get_rider_orders(): the orders assigned to the calling rider, with only the
--    columns src/pages/driver/DriverDeliveries.tsx renders. No user_id, no
--    payment_reference, no payment_proof_path, no full customer name (customer_name is
--    the first word of recipient_name). The existing "Orders: riders read assigned"
--    select policy is deliberately NOT dropped: the page still reads orders directly
--    until the frontend switches to this function. Drop that policy afterwards.
--    requested_delivery_window_* are read through to_jsonb because no migration in the
--    repo creates those columns; they come back null when the live table lacks them.
--
-- 2. public.admin_delete_order(p_order_id): admin-only soft delete. It sets the order to
--    'cancelled' with cancellation_reason 'Removed by admin' and closes its open
--    deliveries, in one transaction (a function body is atomic), instead of hard
--    deleting financial records. Stock: sync_customer_order_stock is an AFTER UPDATE OF
--    status trigger, so the status change restores the stock of orders placed through
--    checkout by itself (it ignores legacy orders and orders already cancelled, so
--    calling this twice never restocks twice). Delivered orders are refused: cancelling
--    one would put stock back that already left the station.
--    NOTE: order_items.order_id is now ON DELETE RESTRICT (20261203110000), so the
--    old client-side hard delete (deliveries, then orders) fails for any order with
--    lines. The admin Orders page must call this function instead.
begin;

create or replace function public.get_rider_orders()
returns table (
  id bigint,
  order_reference text,
  customer_name text,
  order_date timestamptz,
  status text,
  total_amount numeric,
  delivery_address text,
  delivery_latitude double precision,
  delivery_longitude double precision,
  delivery_instructions text,
  cancellation_reason text,
  requested_delivery_window_start timestamptz,
  requested_delivery_window_end timestamptz,
  landmark text,
  barangay text,
  floors integer,
  empties_to_collect integer,
  payment_method text,
  payment_status text
)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, o.order_reference,
    nullif(pg_catalog.split_part(btrim(coalesce(o.recipient_name, '')), ' ', 1), ''),
    o.order_date, o.status::text, o.total_amount, o.delivery_address,
    o.delivery_latitude, o.delivery_longitude, o.delivery_instructions,
    o.cancellation_reason,
    (to_jsonb(o)->>'requested_delivery_window_start')::timestamptz,
    (to_jsonb(o)->>'requested_delivery_window_end')::timestamptz,
    o.landmark, o.barangay, o.floors, o.empties_to_collect,
    o.payment_method, o.payment_status
  from public.orders o
  where auth.uid() is not null
    and exists (
      select 1 from public.deliveries d
      where d.order_id = o.id and d.employee_id = auth.uid()
    )
  order by o.id desc;
$$;

revoke all on function public.get_rider_orders() from public, anon;
grant execute on function public.get_rider_orders() to authenticated;

create or replace function public.admin_delete_order(p_order_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.orders%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Only admins can remove orders.' using errcode = '42501';
  end if;

  select * into target from public.orders o where o.id = p_order_id for update;
  if not found then
    raise exception 'Order not found.' using errcode = 'P0002';
  end if;

  if target.status = 'delivered' then
    raise exception 'A delivered order cannot be removed.' using errcode = '22023';
  end if;

  -- Fires sync_customer_order_stock, which restores stock for checkout orders.
  update public.orders o
  set status = 'cancelled',
      cancellation_reason = 'Removed by admin'
  where o.id = target.id;

  update public.deliveries d
  set status = 'cancelled'
  where d.order_id = target.id
    and d.status not in ('delivered', 'completed', 'cancelled', 'canceled');
end;
$$;

revoke all on function public.admin_delete_order(bigint) from public, anon;
grant execute on function public.admin_delete_order(bigint) to authenticated;

commit;
