alter table public.products
  add column if not exists is_listed boolean not null default true;

update public.products
set is_listed = false
where lower(btrim(name)) = 'sewage water' and price = 999999;

-- Existing deployments may already generate an order reference.
alter table public.orders
  add column if not exists order_reference text,
  add column if not exists checkout_request_id uuid,
  add column if not exists recipient_name text;

create unique index if not exists orders_checkout_request_idx
  on public.orders (user_id, checkout_request_id)
  where checkout_request_id is not null;

create or replace function public.guard_checkout_request_id()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.checkout_request_id is not null and current_user in ('anon', 'authenticated') then
      raise exception 'Orders with a checkout request must use checkout.' using errcode = '42501';
    end if;
  elsif new.checkout_request_id is distinct from old.checkout_request_id then
    raise exception 'The checkout request cannot be changed.' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_checkout_request_id() from public, anon, authenticated;

drop trigger if exists guard_checkout_request_id on public.orders;
create trigger guard_checkout_request_id
  before insert or update of checkout_request_id on public.orders
  for each row execute function public.guard_checkout_request_id();

-- Replaces any earlier version of this function that didn't take a recipient.
drop function if exists public.place_customer_order(uuid, text, jsonb, double precision, double precision, text);

create or replace function public.place_customer_order(
  request_id uuid,
  address text,
  items jsonb,
  latitude double precision default null,
  longitude double precision default null,
  instructions text default null,
  recipient text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer_id uuid := auth.uid();
  placed public.orders%rowtype;
  line record;
  total numeric := 0;
  product_count integer := 0;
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

  select * into placed from public.orders o
  where o.user_id = customer_id and o.checkout_request_id = request_id;

  if found then
    return jsonb_build_object('id', placed.id, 'order_reference', placed.order_reference);
  end if;

  if nullif(btrim(address), '') is null or jsonb_typeof(items) is distinct from 'array'
    or (latitude is null) <> (longitude is null)
    or latitude not between -90 and 90 or longitude not between -180 and 180 then
    raise exception 'CHECKOUT_INVALID';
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

  -- Lock in product order so concurrent carts cannot oversell or deadlock.
  for line in
    select p.id, p.price, p.stock, p.is_listed, i.quantity, i.price as expected_price
    from jsonb_to_recordset(items) as i(product_id bigint, quantity integer, price numeric)
    join public.products p on p.id = i.product_id
    order by p.id
    for update of p
  loop
    if not line.is_listed or line.stock < line.quantity then
      raise exception 'CHECKOUT_STOCK';
    end if;
    if line.price is distinct from line.expected_price then
      raise exception 'CHECKOUT_PRICE';
    end if;
    total := total + line.price * line.quantity;
    product_count := product_count + 1;
  end loop;

  if product_count <> jsonb_array_length(items) then
    raise exception 'CHECKOUT_STOCK';
  end if;

  insert into public.orders (
    user_id, recipient_name, delivery_address, delivery_latitude, delivery_longitude,
    delivery_instructions, total_amount, status, checkout_request_id
  ) values (
    customer_id, nullif(btrim(recipient), ''), btrim(address), latitude, longitude,
    nullif(btrim(instructions), ''), total, 'pending', request_id
  )
  returning * into placed;

  if nullif(placed.order_reference, '') is null then
    update public.orders o
    set order_reference = 'WD-' || placed.id
    where o.id = placed.id
    returning * into placed;
  end if;

  insert into public.order_items (order_id, product_id, quantity, price)
    select placed.id, p.id, i.quantity, p.price
    from jsonb_to_recordset(items) as i(product_id bigint, quantity integer)
    join public.products p on p.id = i.product_id;

  update public.products p
  set stock = p.stock - i.quantity
  from jsonb_to_recordset(items) as i(product_id bigint, quantity integer)
  where p.id = i.product_id;

  return jsonb_build_object('id', placed.id, 'order_reference', placed.order_reference);
end;
$$;

revoke all on function public.place_customer_order(uuid, text, jsonb, double precision, double precision, text, text)
  from public, anon;
grant execute on function public.place_customer_order(uuid, text, jsonb, double precision, double precision, text, text)
  to authenticated;

-- Staff can cancel or reopen orders. Only orders placed through checkout have
-- already reserved stock, so legacy orders must not adjust inventory here.
create or replace function public.sync_customer_order_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  line record;
  restoring boolean := new.status in ('cancelled', 'canceled');
begin
  if old.checkout_request_id is null
    or restoring = (old.status in ('cancelled', 'canceled')) then
    return new;
  end if;

  if auth.uid() is not null and not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('admin', 'employee', 'rider')
  ) then
    raise exception 'Only staff can cancel or reopen this order.' using errcode = '42501';
  end if;

  for line in
    select p.id, p.stock, i.quantity
    from public.order_items i
    join public.products p on p.id = i.product_id
    where i.order_id = old.id
    order by p.id
    for update of p
  loop
    if not restoring and line.quantity > line.stock then
      raise exception 'There is not enough stock to reopen this order.';
    end if;
    update public.products p
    set stock = p.stock + case when restoring then line.quantity else -line.quantity end
    where p.id = line.id;
  end loop;
  return new;
end;
$$;

revoke all on function public.sync_customer_order_stock() from public, anon, authenticated;

drop trigger if exists sync_customer_order_stock on public.orders;
create trigger sync_customer_order_stock
  after update of status on public.orders
  for each row when (old.status is distinct from new.status)
  execute function public.sync_customer_order_stock();
