---
name: Avatar Water Delivery
description: Local refill stations as cards you keep; every delivered order is a blue stamp.
colors:
  stamp-ink: "#0753b5"
  stamp-ink-deep: "#063b83"
  stamp-ink-soft: "rgb(7 83 181 / 9%)"
  stamp-ink-border: "rgb(7 83 181 / 28%)"
  ink-text: "#102b49"
  ink-muted: "#49617b"
  placeholder: "#526983"
  pale-blue-ground: "#f3f8fd"
  card-stock: "#ffffff"
  tint-surface: "#e9f2fb"
  tint-surface-hover: "#ddebf9"
  readonly-surface: "#edf4fb"
  ruled-line: "#dbe8f6"
  card-edge: "#cddcea"
  field-edge: "#758ca5"
  on-fill-muted: "#dcebff"
  seal-yellow: "#e7b23a"
  seal-soft: "rgb(231 178 58 / 22%)"
  danger: "#a32629"
  success: "#126243"
  stamp-ink-dark: "#88c6ff"
  stamp-ink-deep-dark: "#b8dfff"
  fill-dark: "#10457f"
  fill-deep-dark: "#0d3866"
  ink-text-dark: "#edf6ff"
  ink-muted-dark: "#b0c5db"
  ground-dark: "#0b192b"
  card-stock-dark: "#11243a"
  tint-surface-dark: "#172e49"
  ruled-line-dark: "#24405f"
  card-edge-dark: "#304763"
  field-edge-dark: "#7893b0"
  button-text-dark: "#10243b"
  seal-yellow-dark: "#eebc4a"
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
  numeral:
    fontFamily: "system-ui, 'Segoe UI', sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 750
    fontFeature: "tnum"
rounded:
  control: "10px"
  card: "14px"
  notice: "6px"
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
  button-on-fill:
    backgroundColor: "{colors.card-stock}"
    textColor: "{colors.stamp-ink-deep}"
    rounded: "{rounded.control}"
    height: "48px"
  button-on-fill-hover:
    backgroundColor: "{colors.on-fill-muted}"
    textColor: "{colors.stamp-ink-deep}"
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
    backgroundColor: "{colors.stamp-ink}"
    textColor: "{colors.card-stock}"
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
  cart-bar:
    backgroundColor: "{colors.stamp-ink}"
    textColor: "{colors.card-stock}"
    rounded: "{rounded.card}"
    padding: "8px 16px"
    height: "56px"
---

# Design System: Avatar Water Delivery

## Overview

**Creative North Star: "The Suki Card"**

Refill stations give their regulars, their *suki*, a stamp card. This system is that card, printed: every station is a card you keep, and every order is a stamp in stamp-pad blue on it. The pinned blue is not an accent laid over a neutral app; it is the ink the world is made of. It fills the station strip at the top of a card, the hero and closing bands of the landing page, the Reorder bar and the stamps themselves, so key screens carry a committed share of blue rather than a few blue buttons.

Surfaces are white card stock on a pale blue ground, divided by thin ruled lines like a printed card: a header strip, a stamp row, then the actions. Density is medium and phone-first, on a 4px grid with 16 and 24px gaps, with 44px minimum tap targets and a bottom tab bar on phones. Controls stay ordinary web controls; the world speaks through palette, type, ruling and one signature move, the stamp. Dark mode is the same card at night: navy stock, sky-blue ink `#88c6ff`, and solid fills deepened to `#10457f` so white text still reads.

Display lettering is self-hosted Archivo at 700 to 800, tight and sturdy, used for page titles and landing headings only. Everything else is the system stack, which keeps the app quick on phones in outdoor light.

**Key Characteristics:**
- Stamp-ink blue `#0753b5` (dark `#88c6ff`) as the world's material, binding per PRODUCT.md.
- White card stock on pale blue ground, sections divided by 1px ruled lines.
- One circular, rough-edged SVG stamp records order state at every scale.
- Seal-cap yellow appears only for "needs attention" and "on its way".
- Archivo 700–800 for titles; system stack for body; tabular numerals for every price, quantity and order number.
- Flat at rest; soft shadows only on things that float over the page.

## Colors

A committed single-hue system: one blue ink in light and dark variants, blue-tinted neutrals, and one sparing yellow signal.

### Primary
- **Stamp Ink** (#0753b5; dark #88c6ff): primary buttons, links, active nav, stamps, focus rings, selection. As `--fill` it is also the solid strip behind station-card headers, the landing hero and closing bands, and the cart bar.
- **Deep Ink** (#063b83; dark hover #b8dfff): hover for primary buttons and links; `--fill-deep` behind the cart toast and as text color on white buttons sitting on a blue fill.
- **Ink Wash** (rgb(7 83 181 / 9%); dark 12–13%): hover and selected backgrounds for nav tabs, secondary buttons, order rows, settings rows, chosen choice cards and the stamp chip.
- **Fill (dark)** (#10457f, deep #0d3866): in dark mode solid blue areas use this darker fill, not the sky-blue accent, so white text keeps AA contrast.

### Secondary
- **Seal-Cap Yellow** (#e7b23a; dark #eebc4a; soft rgb(231 178 58 / 22%)): the dot on an out-for-delivery stamp, the rider marker on the map, the active-order card while out for delivery, attention notices, line notices in the cart, and the price-changed flash.

### Neutral
- **Ink Navy** (#102b49; dark #edf6ff): body text and headings.
- **Muted Ink** (#49617b; dark #b0c5db): paragraphs, meta text, inactive nav.
- **Pale Blue Ground** (#f3f8fd; dark #0b192b): the page.
- **Card Stock** (#ffffff; dark #11243a): cards, header bar, inputs.
- **Tint Surface** (#e9f2fb; dark #172e49): table headers, product photo wells, the landing sample tray.
- **Ruled Line** (#dbe8f6; dark #24405f): dividers inside a card, header and footer rules, skeleton bars.
- **Card Edge** (#cddcea; dark #304763): card and table borders, tracking connector before it is reached.
- **Field Edge** (#758ca5; dark #7893b0): input borders, cancelled and slot stamps, pending steps.
- **Danger** (#a32629; dark #ffaba5) and **Success** (#126243; dark #81e0b8): errors, invalid fields, status text.

### Named Rules
**The Ink Is the Material Rule.** Blue covers real area on key screens (station strip, hero band, Reorder button, stamps). Do not reduce it to small accents on a grey app, and never swap the hue: `#0753b5` / `#88c6ff` is binding.

**The Seal Rule.** Yellow means "on its way" or "look at this". It never decorates, never fills a button, and never carries body text on its own.

**The Fill Is Not the Accent Rule.** In dark mode, text-bearing blue areas use `--fill` (#10457f) while links and stamps use `--accent` (#88c6ff). Do not put white text on the accent.

## Typography

**Display Font:** Archivo 700–800, self-hosted woff2 (fallback system-ui, Segoe UI, sans-serif)
**Body Font:** system-ui, 'Segoe UI', sans-serif
**Numerals:** the body stack with `font-variant-numeric: tabular-nums`

**Character:** a compact, heavy grotesque for titles over a neutral system face, the way a printed card sets its name bold and the rest plainly.

### Hierarchy
- **Display** (Archivo 800, clamp(2.5rem → 3.5rem), line-height 1.02, -0.035em, max 13ch): the landing hero headline only.
- **Headline** (Archivo 800, clamp(1.625rem → 2.25rem), -0.025em): landing section headings; the closing band grows to clamp(1.875rem → 3rem), line-height 1.05.
- **Page Title** (Archivo 750, 26px on phones, 34px from 48rem, line-height 1.2, -0.02em): every page h1.
- **Title** (system 700, 20px): in-app h2, section headings, station-strip names, grand total.
- **Subtitle** (system 700, 17px): h3, product names, empty-state text.
- **Body** (system 400, 16px, line-height 1.55; scales to 18 or 20px with the text-size preference): paragraphs, inputs.
- **Label** (system 650–700, 15px): labels, buttons, nav links.
- **Meta** (system 400–700, 13px): hints, status, footer, mobile tab labels, stamp chip.

Scale: 13 / 15 / 17 / 20 / 26 / 34px (`--fs-1` to `--fs-6`), rem-based so the accessibility text-size setting scales everything.

### Named Rules
**The Two Voices Rule.** Archivo is for h1 everywhere and h1/h2 on the landing page. In-app h2 and below stay on the system stack.

**The Tabular Rule.** Every price, quantity, count, total and order reference uses tabular numerals.

## Layout

A centered column capped at 76rem, with a 16px gutter on phones and 32px from 48rem. Content pages narrow further: 30rem for focused forms, 42rem for single-column flows, 26.25rem for login and 40rem for register. The station browser stacks on phones and becomes a 4fr / 8fr split from 60rem (sidebar card and active order on the left, station grid on the right). The station grid is auto-fill at a 17rem minimum; a lone station spans the full width with its photo beside its details, so one station never looks like an unfilled grid.

Below 48rem the main nav becomes a fixed bottom tab bar (icon over label, 4rem plus the safe area) and the cart collapses to an icon with a badge. Sticky elements (header, cart bar) go static on screens shorter than 32rem. Spacing runs on 4 / 8 / 12 / 16 / 24 / 32 / 48px; card sections pad 16px, and stacks gap 16px. Tap targets are at least 44px; buttons and inputs are 48px.

The landing page alone breaks out of the column: its hero and closing bands bleed edge to edge in solid fill while their content stays on the page grid.

## Elevation & Depth

Flat by default. Depth comes from card stock on a tinted ground, a 1px card edge, and ruled lines inside the card. Shadows appear only on elements that float over the page or invite a press.

### Shadow Vocabulary
- **Float** (`box-shadow: 0 0.5rem 1.5rem rgb(4 22 45 / 25%)`, 28% on the toast): the sticky cart bar, the cart toast and the checkout submit button.
- **Lift** (`box-shadow: 0 0.35rem 1rem rgb(16 43 73 / 12%)`): hover on the active-order card.

### Named Rules
**The Printed Card Rule.** Cards never carry a shadow at rest. Separate with ruled lines and edges, not elevation.

## Shapes

Gently rounded rectangles: 10px on controls (buttons, inputs, nav tabs, choice cards, photo wells) and 14px on cards, notices, the cart bar and maps. Pills (999px) for the stamp chip, cart badge, sample tag and out-for-delivery status. Circles for stamps, step numbers and map dots. Borders are 1px on cards and 1.5px on controls. The one irregular shape is the stamp's rough ink edge, a fixed SVG path so every stamp is the same stamp.

## Components

### Buttons
- **Shape:** gently rounded (10px), 48px tall, 1.5px border in the fill color.
- **Primary:** stamp ink fill, white label, 15px weight 700, padding 0.6rem 1.25rem.
- **Hover / Focus:** fill and border shift to deep ink over 140ms; focus is a 3px ink outline offset 2px. Disabled drops to 55% opacity.
- **Secondary:** card stock with an ink border and ink label; hover washes with ink at 9%.
- **Text:** underlined ink link at 44px tap height; hover thickens the underline to 2px.
- **On fill (landing bands):** white button with deep-ink label, and a white-outlined transparent button beside it.

### Chips
- **Stamp chip:** ink-wash pill holding a 20px delivered stamp and a tabular order count, on station cards.
- **Status:** out-for-delivery status sits in a seal-soft pill; delivered reads in ink or success green, cancelled in muted or danger.

### Cards / Containers
- **Corner Style:** 14px.
- **Background:** card stock on the pale blue ground.
- **Shadow Strategy:** none at rest (see Elevation).
- **Border:** 1px card edge; sections inside divided by 1px ruled lines.
- **Internal Padding:** 16px per section.
- **Station strip:** an optional solid-fill header strip with white name and muted-white subline, rounded to the card's top corners.

### Inputs / Fields
- **Style:** card stock, 1.5px field-edge border, 10px radius, 48px tall, placeholder in `#526983`.
- **Focus:** border and 3px outline both in stamp ink.
- **Error / Disabled:** invalid fields take a danger border with an inline icon-led error line; read-only fields use the readonly surface with muted text.
- **Choice cards:** radio rows as 56px bordered cards that turn ink-bordered and ink-washed when checked.

### Navigation
- **Desktop:** white header with a ruled bottom edge, wordmark left, 15px weight-600 muted links right; hover and active take the ink wash and ink text. Cart stays ink-colored with a pill badge.
- **Phones:** fixed bottom tab bar with 1.8-stroke line icons over 13px labels; the active tab is ink-washed.
- **Footer:** ruled top edge, muted 13px links.

### The Stamp (signature)
A 32-unit circular SVG with a fixed rough ink edge and a water drop at its center. Four strict states: **filled ink** (delivered or done), **ink outline with soft fill** (in progress; plus a seal-yellow dot when out for delivery), **dashed grey with a dash** (cancelled or failed), **empty ruled circle** (the free slot for the next order). It appears at 20px in chips, 28–32px in stamp rows, order rows and tracking steps, 40px on landing steps, 96px as empty-state art and 112px on the landing hero. When an order lands, the stamp scales from 1.15 to 1 with a fading ink ring over 180ms (cubic-bezier(0.16, 1, 0.3, 1)); it is static under reduced motion.

### Suki Card
The station card a signed-in customer keeps: a fill strip ("Your stations" plus station name), then a stamp row of up to ten orders read oldest to newest ending in the free slot, the last order's items, and a full-width Reorder button.

### Tracking Steps
Four columns joined by 2px ruled connectors that turn ink when reached; done steps show filled stamps, the current step an outline stamp with its label in ink, future steps a small grey ring.

### Cart Bar and Toast
A sticky full-width fill bar (56px, 14px radius, float shadow) with a tabular total, and a deep-ink toast that rises 0.75rem over 180ms after adding to cart.

## Do's and Don'ts

### Do:
- **Do** use `#0753b5` (dark `#88c6ff`) as the only accent, and give it real area: strips, bands, primary actions, stamps.
- **Do** keep each stamp's state truthful to what it labels: filled means done, outline means in progress, dashed means cancelled, the ruled slot means the next order.
- **Do** read stamps, order lists and tracking steps oldest to newest, left to right or top to bottom.
- **Do** divide card sections with 1px `#dbe8f6` ruled lines rather than gaps or shadows.
- **Do** set every price, quantity and order number in tabular numerals.
- **Do** keep tap targets at 44px or more and buttons and inputs at 48px.
- **Do** use `--fill` (#10457f in dark) behind white text and `--on-fill-muted` for its secondary text.

### Don't:
- **Don't** use seal yellow for anything but "on its way" or "needs attention".
- **Don't** use a stamp as a bullet or ornament with no state behind it, or make the free slot imply a reward.
- **Don't** put shadows on cards at rest; shadows belong to floating bars, toasts and the checkout submit.
- **Don't** set in-app h2 and below in Archivo; the display face is for page titles and landing headings.
- **Don't** invent ratings, fees, delivery times or station counts; show one station as one station.
- **Don't** put white text on the dark-mode accent `#88c6ff`.
