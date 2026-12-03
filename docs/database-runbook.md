# Database runbook

How to audit the live Supabase database and apply the new migrations. Written for the
engineering audit items DATA-01 to DATA-04, AUTHZ-02, AUTHZ-04, BUG-01 and SEC-02.

## Warning: the new migrations are untested

They were written without a Supabase CLI, Docker or database access. They are written to be
idempotent and non-destructive (`if not exists`, `create or replace`, constraints added
`NOT VALID`), but nobody has run them. **Apply them to a Supabase branch, or to a local
stack (`supabase start`, `supabase db reset`), before production.** Take a backup (or
confirm point-in-time recovery) first.

## 1. Audit the live database first

Run `supabase/scripts/audit_live_policies.sql` in the SQL Editor. It is read-only. Save
each result. Then compare:

### Expected policies (from the migrations in the repo)

| Table | Expected policy names |
|---|---|
| `public.products` | Anyone can view products; Admins can add products; Admins can update products; Admins can delete products |
| `public.profiles` | Profiles: read own; Profiles: admins read all; Profiles: office staff read customers; Profiles: update own; Profiles: admins update; Profiles: admins delete employees; Admins can read employee profiles |
| `public.orders` | Orders: customers read own; Orders: office staff read all; Orders: riders read assigned; Orders: office staff update; Orders: admins delete |
| `public.order_items` | Order items: customers read own; Order items: office staff read; Order items: riders read assigned |
| `public.deliveries` | Deliveries: office staff read; Deliveries: riders read own; Deliveries: admins insert; Deliveries: admins update; Deliveries: admins delete |
| `public.addresses` | Addresses: read own; Addresses: insert own; Addresses: update own; Addresses: delete own |
| `public.stations` | Anyone can view stations; Admins manage stations |
| `public.station_zones` | Anyone can view station zones; Admins manage station zones |
| `public.station_payment_details` | Customers view payment details; Admins manage payment details |
| `public.product_price_tiers` | Anyone can view price tiers; Admins manage price tiers |
| `public.account_deletion_requests` | Deletion requests: read own; Deletion requests: admins read; Deletion requests: admins update |
| `public.order_audit` (new) | Order audit: admins read |
| `storage.objects` | Payment proofs: customers upload own; Payment proofs: owner and staff read; Payment proofs: staff delete (plus any policies for other buckets) |
| `public.delivery_positions` | none (RLS on, no client access) |

How to read the output:

- A policy in the live database that is **not** in this table is live-only. Find out who
  created it and why. Either add it to a migration or drop it. Permissive policies are
  OR-ed, so an unknown one can only widen access.
- A policy in this table that is **missing** live means that migration was not applied (or
  was edited by hand). Do not assume; check `schema_migrations` (block 7).
- Any public table with `rls_enabled = false` and personal data is a hole.
- The "security definer without search_path" query should return no rows.
- Block 6 shows the status values in use. The new `orders_status_valid` constraint allows
  `pending, preparing, out_for_delivery, delivered, cancelled, canceled, confirmed,
  processing, in_progress, completed`. If any other value (including capitalised ones such
  as `Pending`) exists, normalise those rows before applying, because the constraint
  rejects any later UPDATE of such a row.

### Objects the app uses that the repo does not define

`cancel_rider_delivery`, `get_returned_containers` and `record_returned_containers` are
called from `src/pages/driver/DriverDeliveries.tsx` but are created by no migration in the
repo (`20261126160000_record_returned_containers.sql` was applied, then deleted from git in
commit `3be97a0`). The same goes for the columns `orders.requested_delivery_window_start/end`.
Recover their definitions from the live database
(`select pg_get_functiondef(oid) from pg_proc where proname = '...'`) and commit them as a
migration, otherwise a rebuilt database has a broken driver screen.

## 2. Order to apply the new migrations

All in `supabase/migrations/`, oldest first. Apply in this order only:

1. `20261001000000_baseline_schema.sql` (idempotent `create table if not exists`)
2. `20261001000001_baseline_missing_objects.sql` (`addresses`, `profiles.department`, `orders.cancellation_reason`, `orders.order_reference`)
3. the existing migrations, unchanged (`20261003...` to `20261202...`)
4. `20261203100000_checkout_pending_limit.sql` (open-order cap of 3, input length caps)
5. `20261203110000_protect_financial_records_fks.sql` (FK rules, `orders.user_id` nullable)
6. `20261203120000_order_audit_and_staff_guard.sql` (audit table and trigger, staff column guard, status CHECK)
7. `20261203130000_rider_orders_and_admin_delete.sql` (`get_rider_orders`, `admin_delete_order`)

On the **live** database steps 1 and 2 are no-ops and step 3 is already done; run 4 to 7.
`supabase db push` applies whatever is missing from history, which is why the history
repair below matters.

Ship these frontend changes together with the matching migration:

- **Step 4:** `src/lib/checkoutErrors.ts` already maps `CHECKOUT_PENDING_LIMIT` and
  `CHECKOUT_INPUT`. Deploy it with or before the migration.
- **Step 5 (breaking for the admin page):** `order_items.order_id` becomes `ON DELETE
  RESTRICT`, so the current `deleteOrder` in `src/pages/admin/Orders.tsx` (delete
  deliveries, then delete the order) will fail with a foreign key error for any order
  that has items. Switch it to `supabase.rpc('admin_delete_order', { p_order_id })`
  (step 7) in the same release. Applying 5 without that change breaks the Delete button.
- **Step 7:** point `DriverDeliveries.tsx` at `rpc('get_rider_orders')` instead of
  `from('orders').select('*')`. The function returns `customer_name` (first word only) in
  place of `recipient_name`, and no `user_id`.
- **Account deletion:** `PrivacyControls.tsx` says orders "will be removed". After step 5
  they are kept (with `user_id` set to null). Update the wording once the owner decides how
  retained orders are described.

## 3. After the frontend has switched

- Drop `"Orders: riders read assigned"` and `"Order items: riders read assigned"` on
  `public.orders` / `public.order_items` once nothing selects orders directly as a rider,
  so riders only get data through `get_rider_orders()` (AUTHZ-04).
- Optionally drop `"Orders: admins delete"` (orders should now be soft-cancelled).
- Normalise legacy statuses, then drop `canceled`, `confirmed`, `processing`,
  `in_progress`, `completed` from `orders_status_valid` and run
  `alter table public.orders validate constraint orders_status_valid;`.

## 4. Migration history repair (`supabase migration repair`)

Run these **after** you have looked at block 7 of the audit script. Link the CLI first
(`supabase link --project-ref <ref>`). `repair` edits only the history table; it never
runs SQL.

- **Baseline (`20261001000000`, `20261001000001`).** The live database already has these
  tables, so mark both as applied instead of re-running them (re-running is also safe,
  because they are idempotent):
  `supabase migration repair --status applied 20261001000000 20261001000001`
- **Removed empty file `20261112173000_delivery_assignment_policies.sql`.** It was 0 bytes
  and has been deleted. If the live history has a row for version `20261112173000`,
  `supabase db push` stops with "Remote migration versions not found in local migration
  files". Clear it with:
  `supabase migration repair --status reverted 20261112173000`
- **Deleted `20261126160000_record_returned_containers.sql`.** It was applied live and then
  deleted from git. If the history still lists `20261126160000`, `db push` fails the same
  way. Either restore the file from `318bd15` (`git show 318bd15:supabase/migrations/20261126160000_record_returned_containers.sql`),
  which keeps history and repo aligned and is the better option, or run
  `supabase migration repair --status reverted 20261126160000` and commit the function
  definitions as a new migration (see "Objects the app uses that the repo does not define").
- **Untimestamped baseline.** `water_project.sql` is now `supabase/schema/water_project.legacy.sql`
  and is not a migration. Nothing to repair.

Then `supabase db push --dry-run` to confirm only steps 4 to 7 are pending.

## 5. Auth settings (SEC-02)

`supabase/config.toml` now has an `[auth]` section. The CLI applies it to the **local**
stack; for the hosted project run `supabase config push` (review the diff it prints) or set
the same values in the dashboard (Authentication). Settings in the file:
`site_url`, `additional_redirect_urls`, `minimum_password_length = 8`,
`password_requirements = "lower_upper_letters_digits"`, `enable_confirmations = true`,
`secure_password_change = true`.

Decisions and gaps:

- The client also requires a special character. The server only enforces that with
  `password_requirements = "lower_upper_letters_digits_symbols"`. It was not used because the
  `create-employee` function and its form do not ask for a symbol, so admin-created
  employee passwords would start failing. Switch to the `_symbols` value if you also add a
  symbol rule to that form.
- Supabase has no maximum password length key. The client cap of 16 characters
  (`LIMITS.password.max` in `src/lib/validation/register.ts`) is a product choice; bcrypt
  itself truncates at 72 bytes. The team decision on raising it (audit SEC-12 suggests at
  least 64) is pending.
- Set in the dashboard only (not in `config.toml`, or not verified for the current CLI):
  rate limits (Authentication > Rate Limits), leaked-password protection (hosted Pro
  feature), the SMTP provider and email templates, and session timeouts.
