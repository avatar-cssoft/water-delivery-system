-- STOCK HOARDING: CAP OPEN ORDERS AND INPUT LENGTHS IN place_customer_order (audit DATA-03, DATA-13 in part)
--
-- Apply after 20261201110000_station_domain_and_checkout.sql. UNTESTED: run it on a
-- Supabase branch or local stack first (see docs/database-runbook.md).
--
-- This is the full function from 20261201110000, unchanged in signature, idempotency
-- and every existing check, with two additions:
--   CHECKOUT_PENDING_LIMIT  the customer already holds 3 open orders (DETAIL: the limit).
--                           Checked after the idempotent replay and before any stock is
--                           locked or decremented, so a retry of an existing order still works.
--   CHECKOUT_INPUT          address > 500, recipient > 100, instructions > 500 or
--                           barangay > 100 characters.
-- Customers cannot cancel their own orders yet (DATA-03 asks for that too); that is a
-- separate change.
begin;

create or replace function public.place_customer_order(
  request_id uuid,
  address text,
  items jsonb,
  latitude double precision default null,
  longitude double precision default null,
  instructions text default null,
  recipient text default null,
  delivery_barangay text default null,
  delivery_landmark text default null,
  delivery_floors integer default 0,
  payment_choice text default 'cod',
  empties integer default null,
  expected_total numeric default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer_id uuid := auth.uid();
  placed public.orders%rowtype;
  shop public.stations%rowtype;
  zone_adjustment numeric;
  line record;
  priced jsonb := '[]'::jsonb;
  unit_price numeric;
  v_subtotal numeric := 0;
  v_units integer := 0;
  v_refill_units integer := 0;
  v_base_fee numeric;
  v_floor_fee numeric;
  v_fee numeric;
  v_total numeric;
  v_free boolean := false;
  local_time timestamp;
  product_count integer := 0;
  v_empties integer;
  v_floors integer := coalesce(delivery_floors, 0);
  v_payment text := lower(btrim(coalesce(payment_choice, 'cod')));
  -- Most open orders one customer may hold at a time (DATA-03).
  c_pending_limit constant integer := 3;
  v_open_orders integer;
begin
  if customer_id is null or not exists (
    select 1 from public.profiles p
    where p.id = customer_id and p.role in ('customer', 'user')
  ) then
    raise exception 'CHECKOUT_LOGIN' using errcode = '42501';
  end if;

  if request_id is null then
    raise exception 'CHECKOUT_INVALID';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(customer_id::text || ':' || request_id::text, 0)
  );

  -- A retry of an order that already went through returns that order, whatever the
  -- clock, the stock or the fees say now.
  select * into placed from public.orders o
  where o.user_id = customer_id and o.checkout_request_id = request_id;

  if found then
    return jsonb_build_object(
      'id', placed.id, 'order_reference', placed.order_reference,
      'total', placed.total_amount, 'payment_method', placed.payment_method,
      'payment_status', placed.payment_status);
  end if;

  if nullif(btrim(address), '') is null or jsonb_typeof(items) is distinct from 'array'
    or (latitude is null) <> (longitude is null)
    or latitude not between -90 and 90 or longitude not between -180 and 180
    or v_floors not between 0 and 30
    or v_payment not in ('cod', 'gcash', 'maya', 'bank_transfer')
    or pg_catalog.length(coalesce(delivery_landmark, '')) > 200
    or (empties is not null and empties < 0) then
    raise exception 'CHECKOUT_INVALID';
  end if;

  -- Oversized free text is rejected, not truncated (DATA-03).
  if pg_catalog.length(address) > 500
    or pg_catalog.length(coalesce(recipient, '')) > 100
    or pg_catalog.length(coalesce(instructions, '')) > 500
    or pg_catalog.length(coalesce(delivery_barangay, '')) > 100 then
    raise exception 'CHECKOUT_INPUT';
  end if;

  if jsonb_array_length(items) = 0 or exists (
    select 1
    from jsonb_to_recordset(items) as i(product_id bigint, quantity integer, price numeric)
    group by i.product_id
    having count(*) > 1 or i.product_id is null
      or bool_or(i.quantity is null or i.quantity < 1 or i.price is null)
  ) then
    raise exception 'CHECKOUT_INVALID';
  end if;

  select * into shop from public.stations s where s.is_active order by s.id limit 1;
  if not found then
    raise exception 'CHECKOUT_INVALID';
  end if;

  -- Hours are judged on the server clock in Asia/Manila, never the phone's.
  local_time := pg_catalog.now() at time zone 'Asia/Manila';
  if not (
    extract(isodow from local_time)::integer = any (shop.open_days)
    and local_time::time >= shop.opens_at and local_time::time < shop.closes_at
  ) then
    raise exception 'CHECKOUT_HOURS' using detail = pg_catalog.substr(shop.opens_at::text, 1, 5);
  end if;

  select z.fee_adjustment into zone_adjustment
  from public.station_zones z
  where z.station_id = shop.id
    and public.normalize_barangay(z.barangay) = public.normalize_barangay(delivery_barangay);
  if not found then
    raise exception 'CHECKOUT_ZONE';
  end if;

  -- Cap open orders per customer so one account cannot reserve all the stock. Open =
  -- not delivered or cancelled, and either still 'pending' (staff have not started it)
  -- or not paid yet. Orders staff already accepted and that are paid or cash on
  -- delivery do not count. A per-customer lock makes the count safe against two
  -- simultaneous checkouts with different request ids.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('pending-limit:' || customer_id::text, 0)
  );

  select count(*) into v_open_orders
  from public.orders o
  where o.user_id = customer_id
    and o.status not in ('delivered', 'cancelled', 'canceled')
    and (o.status = 'pending'
      or o.payment_status in ('awaiting_payment', 'verifying', 'failed'));

  if v_open_orders >= c_pending_limit then
    raise exception 'CHECKOUT_PENDING_LIMIT' using detail = c_pending_limit::text;
  end if;

  -- Lock in product order so concurrent carts cannot oversell or deadlock.
  for line in
    select p.id, p.name, p.price, p.stock, p.is_listed, p.kind, p.max_quantity,
      i.quantity, i.price as expected_price,
      (select t.unit_price from public.product_price_tiers t
        where t.product_id = p.id and t.min_quantity <= i.quantity
        order by t.min_quantity desc limit 1) as tier_price
    from jsonb_to_recordset(items) as i(product_id bigint, quantity integer, price numeric)
    join public.products p on p.id = i.product_id
    order by p.id
    for update of p
  loop
    if not line.is_listed or line.stock < line.quantity then
      raise exception 'CHECKOUT_STOCK' using detail = line.id::text, hint = line.name;
    end if;
    if line.quantity > line.max_quantity then
      raise exception 'CHECKOUT_QUANTITY' using detail = line.id::text, hint = line.name;
    end if;
    unit_price := coalesce(line.tier_price, line.price);
    if unit_price is distinct from line.expected_price then
      raise exception 'CHECKOUT_PRICE' using detail = line.id::text, hint = line.name;
    end if;
    v_subtotal := v_subtotal + unit_price * line.quantity;
    v_units := v_units + line.quantity;
    if line.kind = 'refill' then
      v_refill_units := v_refill_units + line.quantity;
    end if;
    priced := priced || jsonb_build_object(
      'product_id', line.id, 'quantity', line.quantity, 'price', unit_price);
    product_count := product_count + 1;
  end loop;

  if product_count <> jsonb_array_length(items) then
    raise exception 'CHECKOUT_STOCK';
  end if;

  if v_units < shop.minimum_gallons then
    raise exception 'CHECKOUT_MINIMUM' using detail = shop.minimum_gallons::text;
  end if;

  v_free := shop.free_delivery_min_subtotal is not null
    and v_subtotal >= shop.free_delivery_min_subtotal;
  v_base_fee := case when v_free then 0 else shop.delivery_fee + zone_adjustment end;
  v_floor_fee := greatest(v_floors - shop.free_floors, 0) * shop.floor_surcharge;
  v_fee := v_base_fee + v_floor_fee;
  v_total := v_subtotal + v_fee;

  if expected_total is not null and expected_total is distinct from v_total then
    raise exception 'CHECKOUT_PRICE';
  end if;

  -- One empty to swap for each refill, unless the customer has fewer.
  v_empties := least(coalesce(empties, v_refill_units), v_refill_units);

  insert into public.orders (
    user_id, recipient_name, delivery_address, delivery_latitude, delivery_longitude,
    delivery_instructions, total_amount, status, checkout_request_id,
    station_id, barangay, landmark, floors, empties_to_collect,
    subtotal, delivery_fee, fee_breakdown, payment_method, payment_status
  ) values (
    customer_id, nullif(btrim(recipient), ''), btrim(address), latitude, longitude,
    nullif(btrim(instructions), ''), v_total, 'pending', request_id,
    shop.id, btrim(delivery_barangay), nullif(btrim(delivery_landmark), ''), v_floors, v_empties,
    v_subtotal, v_fee,
    jsonb_build_object('base', shop.delivery_fee, 'zone', zone_adjustment,
      'floors', v_floor_fee, 'free_delivery', v_free),
    v_payment, case when v_payment = 'cod' then 'unpaid' else 'awaiting_payment' end
  )
  returning * into placed;

  if nullif(placed.order_reference, '') is null then
    update public.orders o
    set order_reference = 'WD-' || placed.id
    where o.id = placed.id
    returning * into placed;
  end if;

  insert into public.order_items (order_id, product_id, quantity, price)
    select placed.id, x.product_id, x.quantity, x.price
    from jsonb_to_recordset(priced) as x(product_id bigint, quantity integer, price numeric);

  update public.products p
  set stock = p.stock - x.quantity
  from jsonb_to_recordset(priced) as x(product_id bigint, quantity integer, price numeric)
  where p.id = x.product_id;

  return jsonb_build_object(
    'id', placed.id, 'order_reference', placed.order_reference,
    'total', placed.total_amount, 'payment_method', placed.payment_method,
    'payment_status', placed.payment_status);
end;
$$;

revoke all on function public.place_customer_order(
  uuid, text, jsonb, double precision, double precision, text, text, text, text, integer, text, integer, numeric)
  from public, anon;
grant execute on function public.place_customer_order(
  uuid, text, jsonb, double precision, double precision, text, text, text, text, integer, text, integer, numeric)
  to authenticated;

commit;
