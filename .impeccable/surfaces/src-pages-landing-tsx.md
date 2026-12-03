---
version: 1
slug: "src-pages-landing-tsx"
primary_target: "src/pages/Landing.tsx"
related_targets: []
---

# Surface brief: public landing (/)

## Scope and mode
- Route: `/` for visitors who aren't signed in (`src/pages/Landing.tsx`). Signed-in customers get the station browser instead.
- Visitor mode: **Persuade**.

## Audience, job, action
- Audience: households in nearby barangays, on phones, who run out of 5-gallon water and want a refill delivered.
- Job: show in one screen what the app does (pick a station, order refills, track the rider), then get them to a station.
- Primary action: one **Order water** button (`/stations`), repeated in the closing band beside **Create an account**. The hero has a plain "Already have an account? Log in" line instead of a second button.

## Proof and content
- Only true things, from the live station row (`useStation()`): the kicker with city and barangays covered, the barangay marquee, the station card(s), and a "Before you order" facts list (delivery fee, per-floor surcharge, minimum gallons, hours, zones). Each fact and the floating station chip render only when that field exists; sample stations never show.
- No ratings, testimonials, customer counts or delivery-time claims (none exist).

## Direction (as shipped)
- THESIS: the landing is the front of the Suki Card. It refuses the stock marketplace hero (grey grid of photo cards under a blue header) and leads with a full jug and the empty slot for the first order.
- OWN-WORLD: the DESIGN.md "Suki Card" world with the Claude Design landing tones kept by choice: sky-tint (`--surface`) hero and closing bands with waves and rising bubbles, a barangay marquee, a bobbing station chip, small kickers; white card stock with ruled lines; Archivo 800 headings; the stamp as the one signature.
- STORY: understand you pick a local station and get refills to your door; believe it because the real station, zones and delivery details are shown; act with Order water.
- FIRST VIEWPORT: sky-tint band, Archivo headline "Water refills from a station near you." (max 13ch) with a short body, the single **Order water** button and the log-in line on the left; jug photo on the right with a 112px ruled slot stamp (the free slot for the next order, on a card-stock disc so it reads over the photo) at its top-right corner and the station chip bobbing at its lower left (stacks below the copy on phones).
- FORM: band / barangay marquee / four-step card grid ("From empty jug to your door") / station cards / "Before you order" fact list (only with live data) / closing band. World seed reference seed:07bdddae67b1076f (Suki Card world roll); the landing's form was not rolled separately.
- FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Memorable moment
The slot stamp settling (180ms scale, no ink ring) onto the jug photo in the hero: an honest empty slot, not a delivered stamp, because no order exists yet.

## Constraints
- Headings and copy are checked by tests; keep text stable unless tests change too.
- Station data comes from `useStation()`; the single-station layout must stay full width, never a lone card in an empty grid.

## Open
- When more than one real station lists, revisit the stations section layout and the heading.
