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
- **Open:** there is only one real station today (Avatar Water Station). There's no `stations` table yet, and products and orders aren't linked to a station.
- **Open:** station ratings, reviews, delivery fees and delivery-time estimates don't exist.

## Brand Commitments
- Keep the blue theme: a light ground with accent `#0753b5` (hover `#063b83`), and `#88c6ff` as the accent in dark mode. The user made this binding on 2026-11-30.
- The Avatar wordmark (`src/assets/icons/avatar-wordmark.png`) and icon (`public/avatar-icon.png`).

## Evidence on Hand
- Photos: `src/assets/images/products/water-refill.jpg` (also a 640px version), `refill-jug.jpg`, and `src/assets/images/station-preview.jpg`.
- No testimonials, ratings, customer counts or delivery-time claims exist. Don't invent them.

## Product Principles
1. Reordering a refill is the fastest path in the app.
2. Picking a station should feel as familiar as browsing a marketplace listing.
3. Show only what's true: one station is shown as one station, with no made-up ratings or fees.
4. Built for phones first, for outdoor light and one-handed use.

## Accessibility & Inclusion
Keep the skip-to-content link, visible focus states and the accessibility preferences on the Settings page (`AccessibilityPreferences.tsx`). Text must meet WCAG AA contrast in both themes.
