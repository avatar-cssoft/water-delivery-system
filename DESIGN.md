---
name: Avatar Water Delivery
description: Local refill stations as cards you keep; every delivered order is a blue stamp.
colors:
  stamp-ink: "#0369a1"
  stamp-ink-deep: "#075985"
  stamp-ink-soft: "rgb(3 105 161 / 9%)"
  stamp-ink-border: "rgb(3 105 161 / 28%)"
  ink-text: "#082f49"
  ink-muted: "#475569"
  placeholder: "#5b6b80"
  pale-blue-ground: "#f0f9ff"
  card-stock: "#ffffff"
  tint-surface: "#e0f2fe"
  tint-surface-hover: "#cdebfd"
  readonly-surface: "#f1f8fe"
  ruled-line: "#e0f2fe"
  card-edge: "#bae6fd"
  field-edge: "#64748b"
  fill: "#bae6fd"
  fill-deep: "#7dd3fc"
  on-fill: "#082f49"
  on-fill-muted: "#0c4a6e"
  decor: "#7dd3fc"
  decor-strong: "#38bdf8"
  seal-yellow: "#fbbf24"
  seal-soft: "rgb(251 191 36 / 22%)"
  danger: "#b91c1c"
  success: "#047857"
  step-cyan-ground: "#cffafe"
  step-cyan-ink: "#0e7490"
  step-blue-ground: "#dbeafe"
  step-blue-ink: "#1d4ed8"
  step-amber-ground: "#fef3c7"
  step-amber-ink: "#92400e"
  stamp-ink-dark: "#7dd3fc"
  stamp-ink-deep-dark: "#bae6fd"
  fill-dark: "#075985"
  fill-deep-dark: "#0c4a6e"
  on-fill-dark: "#ffffff"
  on-fill-muted-dark: "#e0f2fe"
  decor-dark: "#0c4a6e"
  decor-strong-dark: "#0369a1"
  ink-text-dark: "#edf6ff"
  ink-muted-dark: "#b0c5db"
  ground-dark: "#0b192b"
  card-stock-dark: "#11243a"
  tint-surface-dark: "#172e49"
  tint-surface-hover-dark: "#203d5e"
  readonly-surface-dark: "#203753"
  ruled-line-dark: "#24405f"
  card-edge-dark: "#304763"
  field-edge-dark: "#7893b0"
  placeholder-dark: "#a4b9d0"
  button-text-dark: "#082f49"
  seal-yellow-dark: "#eebc4a"
  seal-soft-dark: "rgb(238 188 74 / 24%)"
  danger-dark: "#ffaba5"
  success-dark: "#81e0b8"
typography:
  display:
    fontFamily: "Archivo, system-ui, 'Segoe UI', sans-serif"
    fontSize: "clamp(2.5rem, 1.6rem + 3vw, 3.5rem)"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Archivo, system-ui, 'Segoe UI', sans-serif"
    fontSize: "clamp(1.625rem, 1.2rem + 1.6vw, 2.25rem)"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  page-title:
    fontFamily: "Archivo, system-ui, 'Segoe UI', sans-serif"
    fontSize: "2.125rem"
    fontWeight: 750
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "system-ui, 'Segoe UI', sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  subtitle:
    fontFamily: "system-ui, 'Segoe UI', sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 700
    lineHeight: 1.2
  body:
    fontFamily: "system-ui, 'Segoe UI', sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "system-ui, 'Segoe UI', sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 650
  meta:
    fontFamily: "system-ui, 'Segoe UI', sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
  display-landing:
    fontFamily: "Archivo, system-ui, 'Segoe UI', sans-serif"
    fontSize: "clamp(2.5rem, 1.4rem + 3.8vw, 4rem)"
    fontWeight: 800
    lineHeight: 0.98
    letterSpacing: "-0.04em"
  headline-landing:
    fontFamily: "Archivo, system-ui, 'Segoe UI', sans-serif"
    fontSize: "clamp(1.75rem, 1.2rem + 1.8vw, 2.5rem)"
    fontWeight: 800
    lineHeight: 1.08
  closing-band:
    fontFamily: "Archivo, system-ui, 'Segoe UI', sans-serif"
    fontSize: "clamp(2rem, 1.2rem + 3vw, 3.25rem)"
    fontWeight: 800
    lineHeight: 1.04
  catalog-title:
    fontFamily: "Archivo, system-ui, 'Segoe UI', sans-serif"
    fontSize: "clamp(2rem, 1.4rem + 2vw, 2.75rem)"
    fontWeight: 800
  step-numeral:
    fontFamily: "Archivo, system-ui, 'Segoe UI', sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
  body-large:
    fontFamily: "system-ui, 'Segoe UI', sans-serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.55
  numeral:
    fontFamily: "system-ui, 'Segoe UI', sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 750
    fontFeature: "tnum"
rounded:
  notice: "6px"
  control: "10px"
  landing-button: "12px"
  card: "14px"
  float-card: "1.1rem"
  step-icon: "1rem"
  step-card: "1.25rem"
  panel: "1.5rem"
  photo: "2rem"
  pill: "999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "24px"
  "6": "32px"
  "7": "48px"
  tap: "44px"
components:
  button-primary:
    backgroundColor: "{colors.stamp-ink}"
    textColor: "{colors.card-stock}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "9.6px 20px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.stamp-ink-deep}"
    textColor: "{colors.card-stock}"
  button-secondary:
    backgroundColor: "{colors.card-stock}"
    textColor: "{colors.stamp-ink}"
    rounded: "{rounded.control}"
    padding: "9.6px 20px"
    height: "48px"
  button-secondary-hover:
    backgroundColor: "{colors.stamp-ink-soft}"
    textColor: "{colors.stamp-ink-deep}"
  button-landing:
    backgroundColor: "{colors.stamp-ink}"
    textColor: "{colors.card-stock}"
    rounded: "{rounded.landing-button}"
    height: "48px"
  button-compact:
    backgroundColor: "{colors.card-stock}"
    textColor: "{colors.stamp-ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  password-toggle:
    backgroundColor: "{colors.card-stock}"
    textColor: "{colors.stamp-ink}"
    rounded: "{rounded.control}"
    width: "48px"
    height: "48px"
  input:
    backgroundColor: "{colors.card-stock}"
    textColor: "{colors.ink-text}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "9.6px 12px"
    height: "48px"
  card:
    backgroundColor: "{colors.card-stock}"
    textColor: "{colors.ink-text}"
    rounded: "{rounded.card}"
    padding: "16px"
  station-strip:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.on-fill}"
    padding: "12px 16px"
  stamp-chip:
    backgroundColor: "{colors.stamp-ink-soft}"
    textColor: "{colors.ink-text}"
    typography: "{typography.meta}"
    rounded: "{rounded.pill}"
    padding: "3.2px 9.6px 3.2px 4px"
  nav-tab-active:
    backgroundColor: "{colors.stamp-ink-soft}"
    textColor: "{colors.stamp-ink}"
    rounded: "{rounded.control}"
    height: "44px"
  landing-step-card:
    backgroundColor: "{colors.card-stock}"
    textColor: "{colors.ink-text}"
    rounded: "{rounded.step-card}"
    padding: "24px"
  landing-step-icon-cyan:
    backgroundColor: "{colors.step-cyan-ground}"
    textColor: "{colors.step-cyan-ink}"
    rounded: "{rounded.step-icon}"
    size: "52px"
  landing-step-icon-blue:
    backgroundColor: "{colors.step-blue-ground}"
    textColor: "{colors.step-blue-ink}"
    rounded: "{rounded.step-icon}"
    size: "52px"
  landing-step-icon-amber:
    backgroundColor: "{colors.step-amber-ground}"
    textColor: "{colors.step-amber-ink}"
    rounded: "{rounded.step-icon}"
    size: "52px"
  driver-badge:
    backgroundColor: "{colors.tint-surface}"
    textColor: "{colors.ink-text}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "44px"
  cart-bar:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.on-fill}"
    rounded: "{rounded.card}"
    padding: "8px 16px"
    height: "56px"
---

# Design System: Avatar Water Delivery

> **Reconciled with shipped CSS (2026-12-01).** `src/index.css` is the source of truth. The palette is Tailwind's sky / slate / amber: sky-50 ground, sky-100 and sky-200 surfaces, sky-700 `#0369a1` for buttons, links and stamps, sky-950 text. Earlier revisions of this file documented a `#0753b5` ink and a `#10457f` dark fill; neither ships. Dark mode is accent `#7dd3fc`, fill `#075985`. Solid "fill" areas (station strips, cart bar) are sky-200 `#bae6fd` with navy text in light mode and `#075985` with white text in dark mode. The landing hero and closing bands sit on the lighter `--surface` (sky-100), not on `--fill`.

## Overview

**Creative North Star: "The Suki Card"**

Refill stations give their regulars, their *suki*, a stamp card. This system is that card, printed: every station is a card you keep, and every order is a stamp in stamp-pad blue on it. The pinned blue is not an accent laid over a neutral app; it is the ink the world is made of. It fills the station strip at the top of a card, the cart bar, the landing bands (sky tint, with sky waves) and the stamps themselves, and it colours every primary button, link and active tab, so key screens carry a committed share of blue rather than a few blue buttons.

Surfaces are white card stock on a pale blue ground, divided by thin ruled lines like a printed card: a header strip, a stamp row, then the actions. Density is medium and phone-first, on a 4px grid with 16 and 24px gaps, with 44px minimum tap targets and a bottom tab bar on phones. Controls stay ordinary web controls; the world speaks through palette, type, ruling and one signature move, the stamp. Dark mode is the same card at night: navy stock, sky-blue ink `#7dd3fc`, and solid fills deepened to `#075985` so white text still reads.

Display lettering is self-hosted Archivo at 700 to 800, tight and sturdy, used for page titles and landing headings only. Everything else is the system stack, which keeps the app quick on phones in outdoor light.

**Key Characteristics:**
- Stamp-ink blue `#0369a1` (dark `#7dd3fc`) as the world's material, binding per PRODUCT.md.
- White card stock on pale blue ground, sections divided by 1px ruled lines.
- One circular, rough-edged SVG stamp records order state at every scale.
- Seal-cap yellow appears only for "needs attention" and "on its way".
- Archivo 700–800 for titles; system stack for body; tabular numerals for every price, quantity and order number.
- Flat at rest; soft shadows only on things that float over the page (cart bar, toast, the landing's bobbing sample ticket).
- The landing page alone is playful: four-tone step cards, a drifting barangay marquee, rising bubbles, slow waves and a bobbing sample ticket, all behind `prefers-reduced-motion: no-preference`.

## Colors

A committed single-hue system: one blue ink in light and dark variants, blue-tinted neutrals, one sparing yellow signal, and on the landing page alone three extra step tones.

### Primary
- **Stamp Ink** (#0369a1, sky-700; dark #7dd3fc): primary buttons, links, active nav, stamps, focus rings, selection, the landing step numerals (about 5.9:1 on white, about 9:1 on dark card stock).
- **Deep Ink** (#075985, sky-800; dark hover #bae6fd): hover for primary buttons and links.
- **Ink Wash** (rgb(3 105 161 / 9%); dark rgb(125 211 252 / 12%)): hover and selected backgrounds for nav tabs, secondary buttons, order rows, chosen choice cards, the stamp chip and the password toggle hover.
- **Fill** (#bae6fd, sky-200, deep #7dd3fc; dark #075985, deep #0c4a6e): the solid area behind station-card strips and the cart bar. Text on it is `--on-fill` (#082f49; dark #ffffff) with `--on-fill-muted` (#0c4a6e; dark #e0f2fe) for secondary text.
- **Decor** (#7dd3fc and #38bdf8; dark #0c4a6e and #0369a1): waves, bubbles, marquee dots and hover borders. Never text.

### Secondary
- **Seal-Cap Yellow** (#fbbf24; dark #eebc4a; soft rgb(251 191 36 / 22%), dark rgb(238 188 74 / 24%)): the dot on an out-for-delivery stamp, the rider marker on the map, the active-order card while out for delivery, the rider's out-for-delivery status badge, attention notices, line notices in the cart, and the price-changed flash.

### Tertiary (landing step tones only)
Each step in "How ordering works" gets its own tinted icon tile. The first uses the system's `--surface` and Stamp Ink; the other three are fixed colours scoped to `.landing-step-icon[data-tone]`:
- **Sky** (default tone): tile `--surface` (#e0f2fe), glyph Stamp Ink.
- **Cyan** (tile #cffafe, glyph #0e7490), **Blue** (tile #dbeafe, glyph #1d4ed8), **Amber** (tile #fef3c7, glyph #92400e).
- In dark mode all four tones collapse to `--surface` with the `--accent` glyph; the tones are a light-mode flourish and carry no meaning.

### Neutral
- **Ink Navy** (#082f49; dark #edf6ff): body text and headings.
- **Muted Ink** (#475569; dark #b0c5db): paragraphs, meta text, inactive nav.
- **Pale Blue Ground** (#f0f9ff; dark #0b192b): the page.
- **Card Stock** (#ffffff; dark #11243a): cards, header bar, inputs.
- **Tint Surface** (#e0f2fe, hover #cdebfd; dark #172e49, hover #203d5e): table headers, product photo wells, landing bands, the rider status badge.
- **Read-only Surface** (#f1f8fe; dark #203753): read-only fields.
- **Ruled Line** (#e0f2fe; dark #24405f): dividers inside a card, header and footer rules, skeleton bars.
- **Card Edge** (#bae6fd; dark #304763): card and table borders, tracking connector before it is reached.
- **Field Edge** (#64748b; dark #7893b0): input borders, cancelled and slot stamps, pending steps.
- **Placeholder** (#5b6b80; dark #a4b9d0).
- **Danger** (#b91c1c; dark #ffaba5) and **Success** (#047857; dark #81e0b8): errors, invalid fields, status text, rider delivered and cancelled badges.

### Named Rules
**The Ink Is the Material Rule.** Blue covers real area on key screens (station strip, cart bar, landing bands, stamps). Do not reduce it to small accents on a grey app, and never swap the hue: `#0369a1` / `#7dd3fc` is binding.

**The Seal Rule.** Yellow means "on its way" or "look at this". It never decorates, never fills a button, and never carries body text on its own.

**The Fill Is Not the Accent Rule.** Text-bearing solid blue areas use `--fill` with `--on-fill` (navy on sky-200 in light, white on `#075985` in dark), while links and stamps use `--accent`. Do not put white text on the dark-mode accent `#7dd3fc`, and do not put accent-coloured text on a fill. (Changed: the older rule assumed a dark `#10457f` fill and white-on-blue in light mode; neither ships.)

**The Tone Stays on the Landing Rule.** The cyan, blue and amber step tones belong to the landing steps only. In the app, blue is one ink and yellow means one thing.

**The Large Numeral Floor Rule.** Decorative large type still needs 3:1. Use `--accent`, never `--fill` or `--decor`, for numerals set on card stock.

## Typography

**Display Font:** Archivo 700–800, self-hosted woff2 (fallback system-ui, Segoe UI, sans-serif)
**Body Font:** system-ui, 'Segoe UI', sans-serif
**Numerals:** the body stack with `font-variant-numeric: tabular-nums`

**Character:** a compact, heavy grotesque for titles over a neutral system face, the way a printed card sets its name bold and the rest plainly.

### Hierarchy
- **Display** (Archivo 800, clamp(2.5rem → 4rem) as shipped on the landing h1, line-height 0.98, -0.04em, max 13ch): the landing hero headline only.
- **Headline** (Archivo 800, clamp(1.625rem → 2.25rem), -0.025em; landing h2 as shipped clamp(1.75rem → 2.5rem), line-height 1.08): landing section headings; the closing band grows to clamp(2rem → 3.25rem), line-height 1.04. The catalog hero title uses clamp(2rem → 2.75rem), Archivo 800 on the fill.
- **Page Title** (Archivo 750, 26px on phones, 34px from 48rem, line-height 1.2, -0.02em): every page h1.
- **Title** (system 700, 20px): in-app h2, section headings, station-strip names, grand total.
- **Subtitle** (system 700, 17px): h3, product names, empty-state text.
- **Body** (system 400, 16px, line-height 1.55; scales to 18 or 20px with the text-size preference): paragraphs, inputs.
- **Label** (system 650–700, 15px): labels, buttons, nav links.
- **Meta** (system 400–700, 13px): hints, status, footer, mobile tab labels, stamp chip.
- **Step numeral** (Archivo 800, 1.75rem, `--accent`): the 01 to 04 numbers on landing step cards. Large text, so 3:1 contrast applies.

Scale: 13 / 15 / 17 / 20 / 26 / 34px (`--fs-1` to `--fs-6`), rem-based so the accessibility text-size setting scales everything.

### Named Rules
**The Two Voices Rule.** Archivo is for h1 everywhere and h1/h2 on the landing page. In-app h2 and below stay on the system stack.

**The Tabular Rule.** Every price, quantity, count, total and order reference uses tabular numerals.

## Layout

A centered column capped at 76rem, with a 16px gutter on phones and 32px from 48rem. Content pages narrow further: 30rem for focused forms, 42rem for single-column flows, 26.25rem for login and 40rem for register. The station browser stacks on phones and becomes a 4fr / 8fr split from 60rem (sidebar card and active order on the left, station grid on the right). The station grid is auto-fill at a 17rem minimum; a lone station spans the full width with its photo beside its details, so one station never looks like an unfilled grid.

Below 48rem the main nav becomes a fixed bottom tab bar (icon over label, 4rem plus the safe area) and the cart collapses to an icon with a badge. Sticky elements (header, cart bar) go static on screens shorter than 32rem. Spacing runs on 4 / 8 / 12 / 16 / 24 / 32 / 48px; card sections pad 16px, and stacks gap 16px. Tap targets are at least 44px; buttons and inputs are 48px.

The landing page alone breaks out of the column: its hero and closing bands bleed edge to edge in `--surface` while their content stays on the page grid, joined to the page by wave dividers (5rem and a flipped 4rem). The barangay marquee also bleeds full width. "How ordering works" is an auto-fit grid of four cards with a 14rem minimum and 16px gaps. The hero is copy left, photo right (7fr / 5fr from 60rem), the photo stacking below the copy on phones.

App tables use `.table-wrap` with `.data-table` (cells wrap, a muted 13px second line under a value, 44px row buttons); staff pages use `.staff-page` with `.staff-toolbar` and `.staff-filters` (a flexing search input at 16rem plus a 12rem select, wrapping on phones). The rider dashboard uses an auto-fit `.driver-summary` of stat cards at a 12rem minimum, then a list of `.driver-order` cards.

## Elevation & Depth

Flat by default. Depth comes from card stock on a tinted ground, a 1px card edge, and ruled lines inside the card. Shadows appear only on elements that float over the page or invite a press.

### Shadow Vocabulary
- **Float** (`box-shadow: 0 0.5rem 1.5rem rgb(4 22 45 / 25%)`, 28% on the toast): the sticky cart bar, the cart toast and the checkout submit button.
- **Lift** (`box-shadow: 0 0.35rem 1rem rgb(16 43 73 / 12%)`): hover on the active-order card. Station and landing `.lift` cards also take `0 12px 24px -12px rgb(3 105 161 / 35%)` on hover only, with a 4px rise.
- **Float, landing ticket** (`box-shadow: 0 18px 30px -20px rgb(8 47 73 / 40%)`): the sample ticket that overlaps the hero photo and bobs; it floats, so it may carry a shadow.

### Named Rules
**The Printed Card Rule.** Cards never carry a shadow at rest. Separate with ruled lines and edges, not elevation. This includes the landing hero photo, which sits in a 6px card-stock frame with no shadow; only the bobbing sample ticket floats.

## Shapes

Gently rounded rectangles: 10px on controls (buttons, inputs, nav tabs, choice cards, photo wells, rider badges, address summary) and 14px on cards, notices, the cart bar, maps and data tables. The landing is rounder and is the only place these larger radii appear: 12px on its buttons, 1rem on step icon tiles, 1.1rem on the sample ticket, 1.25rem on step cards, 1.5rem on the stations-page sky panel and 2rem on the hero photo. Pills (999px) for the stamp chip, landing kicker chip, cart badge, sample tag and out-for-delivery status. Circles for stamps and map dots. Borders are 1px on cards and 1.5px on controls. The one irregular shape is the stamp's rough ink edge, a fixed SVG path so every stamp is the same stamp.

## Components

### Buttons
- **Shape:** gently rounded (10px), 48px tall, 1.5px border in the fill color.
- **Primary:** stamp ink fill, white label, 15px weight 700, padding 0.6rem 1.25rem.
- **Hover / Focus:** fill and border shift to deep ink over 140ms; focus is a 3px ink outline offset 2px. Disabled drops to 55% opacity.
- **Secondary:** card stock with an ink border and ink label; hover washes with ink at 9%.
- **Text:** underlined ink link at 44px tap height; hover thickens the underline to 2px.
- **Landing:** the same buttons at a 12px radius (`.landing .btn`); the bands are sky tint, so they use ordinary primary and secondary buttons, not white-on-blue.
- **Compact (`.btn-compact`):** auto width, still 44px tall, 15px label, 16px side padding; used for per-row actions such as Reorder in an order list.

### Chips
- **Stamp chip:** ink-wash pill holding a 20px delivered stamp and a tabular order count, on station cards.
- **Status:** out-for-delivery status sits in a seal-soft pill; delivered reads in ink or success green, cancelled in muted or danger.
- **Rider status badge (`.driver-badge.driver-status[data-status]`):** 44px-tall, 10px-radius, bordered badge in a rider's order card. Default tint surface with ink text; `out_for_delivery` takes a seal-yellow border and seal-soft fill; `delivered` a success border, 12% success wash and success text; `cancelled` (and `canceled`) a danger border, 10% danger wash and danger text. `.driver-total` is the same badge on card stock with tabular numerals. The colours repeat the stamp's states (done, on its way, cancelled) so a rider reads the same language as a customer.

### Cards / Containers
- **Corner Style:** 14px.
- **Background:** card stock on the pale blue ground.
- **Shadow Strategy:** none at rest (see Elevation).
- **Border:** 1px card edge; sections inside divided by 1px ruled lines.
- **Internal Padding:** 16px per section.
- **Station strip:** an optional solid-fill header strip (sky-200; dark `#075985`) with `--on-fill` name and `--on-fill-muted` subline, rounded to the card's top corners.
- **Address summary (`.address-summary`):** a ruled, 10px-radius box in the checkout and confirmation flow showing the chosen drop-off address in tabular text, 4px line gap, 12px by 16px padding. No fill, no shadow.
- **Confirmation next-step (`.confirmation-next`):** a 24rem-max plain paragraph under the confirmation stamp telling the customer what happens next; actions below it are full width, with a centred row of text links.
- **Order row action (`.order-row-action`):** the Reorder button and its inline error sit in the order row's second column, lifted above the row's stretched link (z-index 1); errors read in danger. `.tracking-reorder` is the same pair on the tracking page.
- **Data table (`.table-wrap > .data-table`):** card-stock wrapper with a 1px card edge, 14px radius and horizontal scroll; the last row has no rule; secondary text under a cell is muted 13px.

### Inputs / Fields
- **Style:** card stock, 1.5px field-edge border, 10px radius, 48px tall, placeholder in `#5b6b80`.
- **Focus:** border and 3px outline both in stamp ink.
- **Error / Disabled:** invalid fields take a danger border with an inline icon-led error line; read-only fields use the readonly surface with muted text.
- **Choice cards:** radio rows as 56px bordered cards that turn ink-bordered and ink-washed when checked.
- **Password field (`.password-field` with `PasswordToggle`):** the input and a 48px-wide eye button side by side, 8px gap. The button is card stock with a field-edge border and ink glyph (1.7-stroke eye, slashed when the password shows); hover borders in ink and washes. It carries `aria-controls`, and an `aria-label` of "Show password" or "Hide password".

### Navigation
- **Desktop:** white header with a ruled bottom edge, wordmark left, 15px weight-600 muted links right; hover and active take the ink wash and ink text. Cart stays ink-colored with a pill badge.
- **Phones:** fixed bottom tab bar with 1.8-stroke line icons over 13px labels; the active tab is ink-washed.
- **Footer:** ruled top edge, muted 13px links.

### The Stamp (signature)
A 32-unit circular SVG with a fixed rough ink edge and a water drop at its center. Four strict states: **filled ink** (delivered or done), **ink outline with soft fill** (in progress; plus a seal-yellow dot when out for delivery), **dashed grey with a dash** (cancelled or failed), **empty ruled circle** (the free slot for the next order). It appears at 20px in chips, 28–32px in stamp rows, order rows and tracking steps, 40px on landing steps, 96px as empty-state art and 112px on the landing hero, where it is the empty slot on a card-stock disc over the photo, since no order exists yet. When an order lands, the stamp scales from 1.15 to 1 with a fading ink ring over 180ms (cubic-bezier(0.16, 1, 0.3, 1)); it is static under reduced motion. The slot on the landing hero has no ink ring, only the scale settle.

### Suki Card
The station card a signed-in customer keeps: a fill strip ("Your stations" plus station name), then a stamp row of up to ten orders read oldest to newest ending in the free slot, the last order's items, and a full-width Reorder button.

### Tracking Steps
Four columns joined by 2px ruled connectors that turn ink when reached; done steps show filled stamps, the current step an outline stamp with its label in ink, future steps a small grey ring.

### Home (customer `/stations`)
One column on phones; from 60rem a two-column grid (4fr / 8fr, or 5fr / 7fr with `.home.is-returning`). A returning customer (signed in with at least one order) gets the heading "Ready for your next refill?", then the active order, the Suki Card with Reorder, the delivery check and shortcuts on the left, and the station card on the right; everyone else gets "Find your water station" with the station search first. The delivery check appears only when the station has zones on record: with one station it asks "Does the station deliver to you?" and answers in a status line ("<Station> delivers to <barangay>." or "doesn’t deliver to <barangay> yet."); with several stations it filters the list as "Your barangay". The Change station link in the catalog's station strip is hidden unless more than one station can take orders.

### Landing Steps and Motion
"How ordering works" is four step cards (card stock, 1px card edge, 1.25rem radius, 24px padding, no shadow). Each shows a 3.25rem icon tile in its tone (sky, cyan, blue, amber; see Tertiary colors) beside a large step numeral 01 to 04 in `--accent`. The numerals carry real sequence, which is the one reason numbering is allowed.

Landing motion, all inside `@media (prefers-reduced-motion: no-preference)` and animating only transform and opacity:
- **Rise:** sections and the auth card enter with `rise` (700ms, `cubic-bezier(0.16, 1, 0.3, 1)`, 18px up, staggered by `--delay`); the cart bar slides up (600ms, 300ms delay).
- **Bob:** the sample ticket floats on a 5s ease-in-out loop, 10px up.
- **Waves:** two layered SVG waves drift sideways, front 16s and back 26s reversed, linear.
- **Bubbles:** translucent card-edged circles rise 22rem over 8s while fading in and out (invisible at rest).
- **Marquee:** the barangay list scrolls 80s linear and pauses on hover.
- **Lift:** station and step cards rise 4px on hover over 250ms.
- **Product jug:** the jug art on product cards eases 400ms with the same exponential ease-out on hover (the former bounce overshoot was removed).

Map markers are the one fixed-colour exception to the tokens, because map tiles stay light in both themes: the drop-off crosshair and rider outline use `#082f49` (ink navy) with a white halo, the delivery dot uses `#0369a1`, and the rider dot `#fbbf24` (seal yellow).

Under `prefers-reduced-motion: reduce` none of these run; the stamp landing, toast, price flash and skeletons are switched off separately, and a changed price stays marked with a static seal wash.

### Cart Bar and Toast
A sticky full-width fill bar (sky-200 with navy text; dark `#075985` with white; 56px, 14px radius, float shadow) with a tabular total, and a deep-ink toast that rises 0.75rem over 180ms after adding to cart.

## Do's and Don'ts

### Do:
- **Do** use `#0369a1` (dark `#7dd3fc`) as the only accent, and give it real area: strips, bands, primary actions, stamps.
- **Do** keep each stamp's state truthful to what it labels: filled means done, outline means in progress, dashed means cancelled, the ruled slot means the next order.
- **Do** read stamps, order lists and tracking steps oldest to newest, left to right or top to bottom.
- **Do** divide card sections with 1px `#e0f2fe` ruled lines rather than gaps or shadows.
- **Do** set every price, quantity and order number in tabular numerals.
- **Do** keep tap targets at 44px or more and buttons and inputs at 48px.
- **Do** pair `--fill` with `--on-fill` and `--on-fill-muted` (navy on sky-200 in light, white on `#075985` in dark).
- **Do** keep decorative large text at 3:1 or better; step numerals use `--accent`.
- **Do** wrap landing motion in `prefers-reduced-motion: no-preference`.

### Don't:
- **Don't** use seal yellow for anything but "on its way" or "needs attention".
- **Don't** use a stamp as a bullet or ornament with no state behind it, or make the free slot imply a reward.
- **Don't** put shadows on cards at rest; shadows belong to floating bars, toasts and the checkout submit.
- **Don't** set in-app h2 and below in Archivo; the display face is for page titles and landing headings.
- **Don't** invent ratings, fees, delivery times or station counts; show one station as one station.
- **Don't** put white text on the dark-mode accent `#7dd3fc`.
- **Don't** use the cyan, blue and amber step tones outside the landing steps.
- **Don't** give the landing hero photo or any other card a resting shadow; only floating pieces (the bobbing ticket, cart bar, toast) get one.
