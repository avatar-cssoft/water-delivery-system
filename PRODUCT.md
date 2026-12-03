# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Households in nearby barangays, mostly on their phones. They order 5-gallon water refills, usually as a repeat order when a jug runs out. Staff, admins and delivery riders use the same app for their own dashboards, but the customer pages come first.

## Product Purpose
A water station browser, similar to a marketplace. Customers browse local refill stations, pick the one they want, and order refills from its storefront: catalog, then cart, then checkout. They then track the delivery. Success means a household can find a station, reorder and know when the water arrives, all quickly on a phone.

## Positioning
Local refill stations in one place, chosen the way you'd pick a marketplace listing. Orders keep the drop-off pin confirmed at checkout, and the delivery can be tracked live on a map while the rider is on the way.

## Operating Context
- Customers save addresses with drop-off pins and instructions in an Address Logbook, then choose one at checkout.
- Riders get a daily route list, record returned containers, and share their location during an active delivery.
- Prices are in Philippine pesos (₱, en-PH). Containers are sized in gallons and liters.

## Capabilities and Constraints
- Built with React, Vite and TypeScript, with Supabase for auth and data. It deploys to GitHub Pages with a base path, so full-page redirects use `appPath()` / `navigateTo()`.
- Every existing route and behaviour must keep working. Tests check page headings and text.
- Checkout places orders through the `place_customer_order` RPC (migration `20261130100000_customer_checkout.sql`).
- A `stations` table holds the real station: delivery fee, per-floor surcharge (after any free floors), minimum gallons, opening hours and days, open or closed status and barangay delivery zones. `useStation()` (`src/lib/stations.ts`) loads it, and the landing, catalog and station cards show these only from that data. Sample stations are no longer shown on `/` or `/stations`.
- **Open:** there is only one real station today (Avatar Water Station), and products and orders aren't linked to a station.
- **Open:** station ratings, reviews and delivery-time estimates don't exist.

## Brand Commitments
- Light blue theme (from 2026-12-01, replacing the deeper `#0753b5` ink): Tailwind sky colours. Ground sky-50 `#f0f9ff`, surfaces sky-100/200, accent sky-700 `#0369a1` (hover sky-800 `#075985`), text sky-950 `#082f49`; `#7dd3fc` as the accent in dark mode. Tokens live in `src/index.css`.
- The Avatar wordmark (`src/assets/icons/avatar-wordmark.png`) and icon (`public/avatar-icon.png`).

## Evidence on Hand
- Photos: `src/assets/images/products/water-refill.jpg` (also a 640px version), `refill-jug.jpg`, and `src/assets/images/station-preview.jpg`.
- No testimonials, ratings, customer counts or delivery-time claims exist. Don't invent them.

## Product Principles
1. Reordering a refill is the fastest path in the app. Returning customers see Reorder first on `/stations`.
2. Picking a station should feel as familiar as browsing a marketplace listing.
3. Show only what's true: one station is shown as one station, with no made-up ratings, and fees or hours only from the station's own record.
4. Built for phones first, for outdoor light and one-handed use.

## Accessibility & Inclusion
Keep the skip-to-content link, visible focus states and the accessibility preferences on the Settings page (`AccessibilityPreferences.tsx`). Text must meet WCAG AA contrast in both themes.
