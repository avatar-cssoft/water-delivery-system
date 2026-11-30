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
- Primary action: **Browse stations** (`/stations`). Secondary: **Log in to reorder** (hero), **Create an account** (closing band).

## Proof and content
- Only true things: the real station list with an honest count ("1 station listed"), the real jug and station photos, and a sample of the real stations page (tracking steps plus a Suki Card), labelled "Sample" with a caption saying it fills in as you order.
- No ratings, testimonials, customer counts, fees or delivery-time claims (none exist).

## Direction (as shipped)
- THESIS: the landing is the front of the Suki Card. It refuses the stock marketplace hero (grey grid of photo cards under a blue header) and leads with a stamp landing on a full jug.
- OWN-WORLD: the DESIGN.md "Suki Card" world. Edge-to-edge stamp-ink fill bands for hero and close; white card stock with ruled lines between; Archivo 800 headings; the stamp as the one signature.
- STORY: understand you pick a local station and get refills to your door; believe it because reorder and live tracking are shown as the real UI; act by browsing stations.
- FIRST VIEWPORT: fill band, Archivo headline "Your next refill, a tap away." (max 13ch) with one-line body and two buttons on the left; jug photo on the right sitting on the band's lower edge with a 112px delivered stamp landing at its top-right corner (stacks below the copy on phones). Primary action is the white button, first in the row.
- FORM: band / ruled four-step card / copy + sample split / station list / closing band. World seed reference seed:07bdddae67b1076f (Suki Card world roll); the landing's form was not rolled separately.
- FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Memorable moment
The delivered stamp landing (180ms) on the jug photo in the hero.

## Constraints
- Headings and copy are checked by tests; keep text stable unless tests change too.
- Station count and list come from `src/lib/stations`; the single-station layout must stay full width, never a lone card in an empty grid.

## Open
- When a `stations` table exists and more stations list, revisit the stations section layout and the count line.
