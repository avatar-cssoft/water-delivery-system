# Water Delivery System

CSSOFT1 Software Engineering 1 project by Team Avatar (BSCS IAB1, University of Baguio, SY 2026-2027).

A web and mobile app where customers order water refills, pick a delivery slot, pay by cash or e-wallet, and track their order. Riders get a daily delivery list, and admins manage stock, prices, containers, and reports. The AI feature is an agentic workflow using Small Language Models (SLMs) for chat ordering and dispatch suggestions.

## Sprint
| Sprint | Goal / Focus | Status | Dates |
| :--- | :--- | :--- | :--- |
| **Sprint 1** | User authentication & database setup | ✅ Completed | Sept 7 - Oct 14 2026 |
| **Sprint 2** | Dashboard UI and API integration | 🚧 In Progress | Oct 15 - Oct 23, 2026 |
| **Sprint 3** | -------------------------------- | 📅 Upcoming |Nov 4 - Nov 23, 2026  |

## DataBase Diagram
<img width="838" height="579" alt="image" src="https://github.com/user-attachments/assets/a5dc3506-085f-44db-90d6-b33212626ed7" />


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

The map uses Leaflet and OpenStreetMap tiles by default. Set
`VITE_MAP_TILE_URL` and `VITE_MAP_TILE_ATTRIBUTION` to use another tile provider.
Riders share location from the open driver dashboard. Device location requires HTTPS
or localhost and permission from the rider. Customers can follow the status in My orders.
