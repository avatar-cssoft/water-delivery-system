-- PAYMENT REFERENCES AND PROOF-OF-PAYMENT UPLOADS (audit UX-4.3, SEC-2.2, SEC-2.3)
--
-- Apply after 20261201110000_station_domain_and_checkout.sql.
--
-- Manual GCash / Maya / bank-transfer flow: the customer pays the station's number,
-- then sends the reference number (and optionally a screenshot) with
-- submit_payment_proof. Staff compare it with the station's own GCash/Maya record
-- and mark the order paid with set_order_payment_status.
--
-- EXTENSION POINT for a real gateway (PayMongo, Xendit, ...): do NOT let the client
-- set 'paid'. An Edge Function that verifies the provider's signed webhook should
-- call a service-role-only function modelled on set_order_payment_status, keyed on
-- the provider's event id (for idempotency) and checking the amount against
-- orders.total_amount. Nothing in this migration depends on a gateway.
begin;

-- 1. One reference number pays one order per payment method --------------------------

create unique index if not exists orders_payment_reference_idx
  on public.orders (payment_method, payment_reference)
  where payment_reference is not null;

alter table public.orders drop constraint if exists orders_payment_reference_shape;
alter table public.orders add constraint orders_payment_reference_shape
  check (payment_reference is null or payment_reference ~ '^[A-Z0-9-]{6,40}$');

-- 2. Private bucket ------------------------------------------------------------------
-- Objects live at <user_id>/<order_id>/<uuid>.<ext>. The bucket also enforces size and
-- content type, but a declared content type is not proof: the browser checks magic
-- bytes before uploading, and staff must still compare against the merchant record.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs', 'payment-proofs', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Customers upload only into their own folder, for one of their own digital-payment
-- orders that is still waiting on payment.
drop policy if exists "Payment proofs: customers upload own" on storage.objects;
create policy "Payment proofs: customers upload own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
    and exists (
      select 1 from public.orders o
      where o.id::text = (storage.foldername(name))[2]
        and o.user_id = (select auth.uid())
        and o.payment_method <> 'cod'
        and o.payment_status in ('awaiting_payment', 'verifying', 'failed')
    )
  );

-- Only the owner and office staff can read. Nobody gets public URLs.
drop policy if exists "Payment proofs: owner and staff read" on storage.objects;
create policy "Payment proofs: owner and staff read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.is_office_staff())
    )
  );

-- Office staff can remove images (retention: delete proofs once an order is settled).
drop policy if exists "Payment proofs: staff delete" on storage.objects;
create policy "Payment proofs: staff delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'payment-proofs' and (select public.is_office_staff()));

-- 3. Customer submits a reference (and optional proof path) --------------------------

create or replace function public.submit_payment_proof(
  target_order_id bigint,
  reference text,
  proof_path text default null
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.orders%rowtype;
  clean_reference text := upper(btrim(coalesce(reference, '')));
begin
  select * into target from public.orders o
  where o.id = target_order_id and o.user_id = auth.uid()
  for update;

  if not found or target.payment_method = 'cod' then
    raise exception 'PAYMENT_UNAVAILABLE' using errcode = '42501';
  end if;

  if target.payment_status not in ('awaiting_payment', 'verifying', 'failed')
     or target.status in ('cancelled', 'canceled') then
    raise exception 'PAYMENT_UNAVAILABLE' using errcode = '42501';
  end if;

  if clean_reference !~ '^[A-Z0-9-]{6,40}$' then
    raise exception 'PAYMENT_REFERENCE_INVALID';
  end if;

  if proof_path is not null and proof_path !~ (
    '^' || auth.uid()::text || '/' || target.id::text || '/[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$'
  ) then
    raise exception 'PAYMENT_PROOF_INVALID';
  end if;

  begin
    update public.orders o
    set payment_reference = clean_reference,
        payment_proof_path = coalesce(proof_path, o.payment_proof_path),
        payment_status = 'verifying'
    where o.id = target.id;
  exception when unique_violation then
    raise exception 'PAYMENT_REFERENCE_USED';
  end;
end;
$$;

revoke all on function public.submit_payment_proof(bigint, text, text) from public, anon;
grant execute on function public.submit_payment_proof(bigint, text, text) to authenticated;

-- 4. Staff decide ------------------------------------------------------------------------

create or replace function public.set_order_payment_status(target_order_id bigint, next_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_office_staff() then
    raise exception 'Only office staff can review payments.' using errcode = '42501';
  end if;

  if next_status not in ('paid', 'failed', 'awaiting_payment', 'unpaid') then
    raise exception 'Invalid payment status.' using errcode = '22023';
  end if;

  -- Cash on delivery is only ever 'unpaid' or 'paid' (collected by the rider).
  update public.orders o
  set payment_status = next_status
  where o.id = target_order_id
    and (o.payment_method <> 'cod' or next_status in ('unpaid', 'paid'));

  if not found then
    raise exception 'Order not found or status not allowed.' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.set_order_payment_status(bigint, text) from public, anon;
grant execute on function public.set_order_payment_status(bigint, text) to authenticated;

commit;
