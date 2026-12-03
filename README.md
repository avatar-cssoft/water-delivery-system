# Water Delivery System

CSSOFT1 Software Engineering 1 project by Team Avatar (BSCS IAB1, University of Baguio, SY 2026-2027).

A web and mobile app where customers order water refills, pick a delivery slot, pay by cash or e-wallet, and track their order. Riders get a daily delivery list, and admins manage stock, prices, containers, and reports. The AI feature is an agentic workflow using Small Language Models (SLMs) for chat ordering and dispatch suggestions.

## Sprint
| Sprint | Goal / Focus | Status | Dates |
| :--- | :--- | :--- | :--- |
| **Sprint 1** | User authentication & database setup | ✅ Completed | Sept 7 - Oct 14 2026 |
| **Sprint 2** | Dashboard UI and API integration | ✅ Completed | Oct 15 - Oct 23, 2026 |
| **Sprint 3** | Complete the end-to-end ordering and delivery system | ✅ Completed | Nov 4 - Nov 13, 2026 |
| **Sprint 4** | Finalize and verify all remaining system features | ✅ Completed | Nov 14 - Nov 26, 2026 |

## DataBase Diagram
<img width="1347" height="1418" alt="updated-schema-visualizer" src="https://github.com/user-attachments/assets/604c203e-f909-41bd-96d0-8f9cfaedcf79" />


## Branches

* `main` holds reviewed, merged work only.
* Work on a feature branch named after its GitHub issue number, for example `feature/12-role-based-access`, and merge it through a reviewed pull request.
* Write `Closes #12` in the pull request description so the issue closes and its card moves to Done on the [project board](https://github.com/orgs/avatar-cssoft/projects/1) when the pull request merges.
* Older branches and commits use Jira keys (`SCRUM-19`). Each GitHub issue lists its old Jira key at the bottom.

## Tech stack

* React + TypeScript, built with Vite
* React Router for pages
* Supabase for the database and auth (`@supabase/supabase-js`)
* GitHub Actions CI runs lint and build on every pull request

## Getting started

Requires Node.js 24.

```bash
npm install
cp .env.example .env.local
# then fill in your Supabase URL and publishable key

npm run dev
```

| Command           | What it does                        |
| ----------------- | ----------------------------------- |
| `npm run dev`     | Start the dev server                |
| `npm run build`   | Type-check and build for production |
| `npm run lint`    | Run linting                         |
| `npm run preview` | Preview the production build        |

## Project structure

```text
src/
  components/     shared UI (Layout, nav)
  lib/supabase.ts Supabase client
  pages/
    auth/         Login, Register
    customer/     ordering, slots, payment, tracking
    rider/        daily delivery list
    admin/        stock, prices, containers, reports
  types/          shared TypeScript types

supabase/
  migrations/     SQL migrations
```

### Delivery maps and tracking

Apply `supabase/migrations/20261125220000_delivery_tracking.sql` to the Supabase project
after the existing application tables, including `addresses`, are installed. The migration
adds the drop-off fields and the authenticated delivery tracking functions. Validate the
project's existing order, address, and delivery row-level security policies in staging.

Apply `supabase/migrations/20261130100000_customer_checkout.sql` after the delivery
tracking migration and before deploying the updated checkout. It saves orders and items
together, handles retries, and reserves stock for each order. Set `VITE_DELIVERY_AREA`
to the station's verified service area if it should appear on the homepage.

### QA audit fixes (security, delivery rules, payments, privacy)

Apply these after `20261130100000_customer_checkout.sql`, in this order, and test them
on a local or branch database before production. The row-level security migration changes
what staff and riders can read.

1. `20261201100000_row_level_security.sql`: RLS on profiles, orders, order items,
   deliveries and addresses. New profiles always start as `user`, and admins are promoted in the dashboard.
2. `20261201110000_station_domain_and_checkout.sql`: station fees, minimum order, hours
   (Asia/Manila) and delivery zones, refill vs new container, bulk prices, payment method,
   all enforced in `place_customer_order`.
3. `20261201120000_payment_proofs.sql`: a private storage bucket for GCash, Maya and bank receipts.
4. `20261201130000_privacy_rights.sql`: data export and delete-account requests (RA 10173).

After applying them, fill in the placeholder data: `station_zones` (real barangays, fees,
coordinates), `station_payment_details`, and the station phone (`VITE_STATION_PHONE` or
`stations.contact_phone`). Also replace the DPO contact in `src/pages/Privacy.tsx`. In Supabase Auth, turn on
leaked-password protection, CAPTCHA and email confirmation.

### Email-first registration

Registration emails a verification link that opens `/get-started`, where the customer adds a name and
password. Apply `20261202100000_complete_signup.sql` after the migrations above. It adds the
`complete_signup` RPC and makes `profiles.phone` and `profiles.address` optional. In Supabase Auth, add
`<site>/get-started` and `<site>/reset-password` to the allowed redirect URLs.

The map uses Leaflet and OpenStreetMap tiles by default. Set
`VITE_MAP_TILE_URL` and `VITE_MAP_TILE_ATTRIBUTION` to use another tile provider.
Riders share location from the open driver dashboard. Device location requires HTTPS
or localhost and permission from the rider. Customers can follow the status in My orders.
