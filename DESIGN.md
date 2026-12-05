---
name: House Help Tracker
description: Daily attendance and month-end pay for household staff, set as a paid receipt.
colors:
  band: "#24206e"
  band-2: "#2f2a88"
  band-ink: "#ffffff"
  band-ink-2: "#cfcdf5"
  band-ink-3: "#a3a0de"
  band-rule: "rgb(255 255 255 / 0.14)"
  accent: "#4338ca"
  accent-hover: "#3730a3"
  accent-ink: "#ffffff"
  ground: "#f3f4f9"
  surface: "#ffffff"
  surface-2: "#f7f7fc"
  rule: "#e2e3ee"
  rule-strong: "#c9cbdf"
  ink: "#121230"
  ink-2: "#4b4d70"
  ink-3: "#66688a"
  knock: "#ffffff"
  worked: "#0f9f55"
  worked-tint: "#e2f5e9"
  worked-ink: "#07693a"
  worked-glow: "#4ee39a"
  half: "#d18406"
  half-tint: "#fcefd6"
  half-ink: "#7f4f00"
  half-glow: "#ffc35a"
  absent: "#d92d4c"
  absent-tint: "#fce6ea"
  absent-ink: "#9e1530"
  absent-glow: "#ff8098"
  off: "#7a7d9c"
  off-tint: "#ebecf4"
  off-ink: "#4b4d70"
  off-glow: "#b9b8e8"
typography:
  money-hero:
    fontFamily: "Anek Latin, ui-sans-serif, system-ui, sans-serif"
    fontSize: "48px"
    fontWeight: 760
    lineHeight: 1
    letterSpacing: "-0.015em"
    fontFeature: "tnum"
    fontVariation: "'wdth' 112"
  display:
    fontFamily: "Anek Latin, ui-sans-serif, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Anek Latin, ui-sans-serif, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Anek Latin, ui-sans-serif, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.25
  body:
    fontFamily: "Anek Latin, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.375
  label:
    fontFamily: "Anek Latin, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.375
  money-row:
    fontFamily: "Anek Latin, ui-sans-serif, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 760
    letterSpacing: "-0.015em"
    fontFeature: "tnum"
    fontVariation: "'wdth' 112"
rounded:
  cell: "2px"
  sm: "8px"
  control: "10px"
  md: "12px"
  lg: "16px"
  sheet: "22px"
  full: "9999px"
spacing:
  hair: "2px"
  xs: "6px"
  sm: "12px"
  gutter: "16px"
  md: "20px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.md}"
    padding: "0 20px"
    height: "48px"
    typography: "{typography.title}"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-quiet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.md}"
    padding: "0 20px"
    height: "48px"
  button-band-pill:
    backgroundColor: "{colors.band-ink}"
    textColor: "{colors.band}"
    rounded: "{rounded.full}"
    padding: "0 20px"
    height: "44px"
  input:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "48px"
  input-focus:
    backgroundColor: "{colors.surface}"
  status-selected-worked:
    backgroundColor: "{colors.worked-tint}"
    textColor: "{colors.worked-ink}"
    rounded: "{rounded.control}"
    size: "40px"
  status-selected-half:
    backgroundColor: "{colors.half-tint}"
    textColor: "{colors.half-ink}"
    rounded: "{rounded.control}"
    size: "40px"
  status-selected-absent:
    backgroundColor: "{colors.absent-tint}"
    textColor: "{colors.absent-ink}"
    rounded: "{rounded.control}"
    size: "40px"
  status-selected-off:
    backgroundColor: "{colors.off-tint}"
    textColor: "{colors.off-ink}"
    rounded: "{rounded.control}"
    size: "40px"
  list-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "14px 16px"
  calendar-cell:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.md}"
    height: "56px"
  sheet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "20px"
  toast:
    backgroundColor: "{colors.band}"
    textColor: "{colors.band-ink}"
    rounded: "{rounded.lg}"
    padding: "12px 16px"
  nav-band-link-active:
    backgroundColor: "rgb(255 255 255 / 0.14)"
    textColor: "{colors.band-ink}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
  nav-bottom-item-active:
    textColor: "{colors.accent}"
    height: "64px"
---

# Design System: House Help Tracker

## Overview

**Creative North Star: "The Paid Receipt"**

The app reads like a UPI payment-success screen. A committed deep-indigo band carries the shell, today's date, and the money figure in white; below it sits a cool working ground where the daily roll call and the month's arithmetic live. The amount owed is always the loudest thing on screen, set in wide, heavy, tabular numerals, and a locked month turns into a settled receipt with a drawn PAID seal and a perforated lower edge.

Density is high and honest: rows are packed, whitespace is not inflated, and hierarchy comes from weight rather than size jumps. Structure is drawn with 1px hairline rules, dashed for receipt line items and a 2px ink rule for totals, instead of shadowed cards. Attendance is one shape code used everywhere (filled disc, half disc, struck ring, dashed ring), so status reads without colour.

Both themes are token-driven from the same names: light is cool off-white with indigo ink, dark is indigo-black with lilac accent. Nothing in a component hard-codes a theme.

**Key Characteristics:**
- Indigo band shell that pages continue directly into their own hero.
- ₹ figures in heavy, 112%-wide tabular numerals; the money is the hero.
- One status code, readable by shape alone, in every place a status appears.
- Hairline rules and tonal surfaces instead of shadowed cards.
- A stamp motion for every status tap and for settling a month.

## Colors

A two-register palette: a saturated indigo band over a quiet cool neutral ground, with four status hues that each come in a solid, a tint, an ink, and a band-safe glow.

### Primary
- **Deep Indigo Band** (band): the shell header, page heroes, and toasts. Always paired with band ink. Its slightly lighter sibling **Band Raise** (band-2) is reserved for depth within the band.
- **Band Ink trio** (band-ink, band-ink-2, band-ink-3): white for primary type on the band, Lavender Mist for secondary lines, Dusk Lavender for tertiary counts. Band dividers use the translucent white band-rule.
- **Receipt Indigo** (accent): the one interactive colour on the ground. Primary buttons, text links ("Edit salary"), the today ring on the calendar, focus outlines, the active bottom-nav item, and the note dot on a calendar day. Hover deepens to accent-hover. In dark mode it becomes a lilac (#a39dff) with dark text on it.

### Secondary (status code)
- **Worked Green** (worked / worked-tint / worked-ink / worked-glow): filled disc with tick; also the PAID seal and the "Settled" label.
- **Half Amber** (half family): half-filled disc; also the warning Notice and pending-sync indicator.
- **Absent Rose** (absent family): struck ring; also advances (−₹), destructive buttons, and delete hovers.
- **Off Slate** (off family): dashed ring.

Solid is the glyph colour on the ground, tint is the selected-control fill, ink is text on tint, glow is the glyph colour on the band.

### Neutral
- **Cool Ground** (ground): page background behind everything below the band.
- **Paper** (surface): list cards, sheets, the settled receipt, the bottom nav.
- **Mist** (surface-2): inputs, calendar cells, the today control track, group headers.
- **Hairline** (rule) and **Firm Hairline** (rule-strong): all borders and dividers; rule-strong on hover and for the sheet grabber.
- **Indigo Ink trio** (ink, ink-2, ink-3): primary text, secondary text, and metadata.
- **Knock** (knock): the cut-out colour inside a filled glyph (the tick) and text on solid Worked.

### Named Rules
**The Band Rule.** The indigo band is the only saturated field. It holds the shell, the day or worker hero, and toasts; it is never used for cards or sections on the ground.

**The Glow-On-Band Rule.** On the band, status glyphs use the glow variants; on the ground, they use the solid variants. Never put a solid status colour on the band.

**The One Accent Rule.** Receipt Indigo is the only interactive colour on the ground. Status colours mean status, never "click here".

## Typography

**Display Font:** Anek Latin (variable, with the wdth axis), falling back to ui-sans-serif, system-ui
**Body Font:** Anek Latin
**Label/Mono Font:** none; numerals use Anek's tabular figures

**Character:** One variable family does everything. Prose stays at normal width; money is pushed to 112% width and weight 760, so figures read as printed totals rather than text.

### Hierarchy
- **Money hero** (760, 48px phone / 60px desktop, line-height 1, 112% width, tabular): the payable figure in the worker hero and the settled receipt (46px). The band month total uses 32px / 44px.
- **Display** (600, 30px phone / 38px desktop, 1.05, tight tracking): today's date on the roll call; worker names in the worker hero at 26px / 30px.
- **Headline** (600, 20px, tight tracking): section heads on the ground ("Mark today", "Attendance"); 18px for aside sections ("How it adds up", "Advances").
- **Title** (600, 16–17px): worker names in rows, sheet titles (19px), button labels.
- **Body** (400, 15–16px, snug): receipt lines, descriptions, band sublines. Inputs are 16px to avoid mobile zoom.
- **Label** (400–500, 12–14px, sentence case): metadata, legends, hints, weekday heads, bottom-nav labels (12px).
- **Money row** (760, 16px, 112% width): every ₹ amount in receipt rows, advances, and row totals; the receipt total uses 24px.

### Named Rules
**The Money Voice Rule.** Every ₹ figure uses the money style (heavy, wide, tabular). Counts and dates use plain tabular numerals. Never set a payable amount in body weight.

**The Weight-Not-Size Rule.** Rank by weight before size. Adjacent levels differ mainly in weight and colour (ink, ink-2, ink-3), not in big size jumps.

## Layout

Mobile first, one column, a 16px gutter, and a content width capped at 64rem (1024px), centred. The band runs full-bleed and its inner content shares that same column. The roll call is a single list card of dense rows: a three-column grid (avatar, name with month strip, today control) on phones, and a fourth right-aligned amount column (7.5rem) from 640px up. The worker page puts attendance and the receipt side by side from 1024px (main column plus a 23rem aside, 32px gap); below that they stack with a 24px gap.

Rhythm is tight: 2px between month-strip cells, 6–8px calendar gaps, 12px label and field gaps, 14px row padding (16px on desktop), 20px sheet padding. The page bottom reserves 96px on phones for the bottom nav.

**The No-Inflation Rule.** Rows stay dense. Do not add vertical padding to make a list feel "airy"; the roll call should show every worker without scrolling on a phone.

## Elevation & Depth

The ground is flat. Depth on the ground comes from tone (ground, surface, surface-2) and from hairlines. Shadows appear only on layers that float above the page: sheets, toasts, menus, and the selected thumb of a segmented control. All shadows are tinted with the indigo-black ink (rgb 10 9 30), never neutral grey. The sheet backdrop is the same ink at 55%.

### Shadow Vocabulary
- **Sheet lift, phone** (`box-shadow: 0 -12px 40px rgb(10 9 30 / 0.18)`): bottom sheet casting upward.
- **Sheet lift, desktop** (`box-shadow: 0 24px 60px rgb(10 9 30 / 0.28)`): centred panel from 640px.
- **Toast** (`box-shadow: 0 14px 36px rgb(10 9 30 / 0.35)`): the band-coloured toast.
- **Menu** (`box-shadow: 0 18px 48px rgb(10 9 30 / 0.22)`): account dropdown.
- **Segment thumb** (`box-shadow: 0 1px 3px rgb(10 9 30 / 0.12)`): the selected option in a segmented control.

### Named Rules
**The Hairline Rule.** Ground content is separated by 1px rules, dashed between receipt line items, with a 2px ink rule above a total. Cards on the ground have a hairline border and no shadow.

## Shapes

Soft, consistent corners that grow with the size of the object: 2px for month-strip cells, 8px for inline links and nav pills, 10px for today-control segments, 12px for buttons, inputs, calendar cells and notices, 16px for list cards and toasts, 22px for sheets (top corners only on phones). Pills and discs (avatars, glyphs, the month picker, band actions) are fully round.

Two signature silhouettes: the **settled receipt** has a scalloped, perforated lower edge (a 7px radial mask repeated along the bottom), and the **PAID seal** is a double ring (solid outer, dotted inner) tilted −12°.

## Components

### Buttons
Tactile and plain: flat fills, no shadow, a slight press.
- **Shape:** gently rounded (12px), 48px tall.
- **Primary:** Receipt Indigo with accent-ink text, 16px semibold, 20px side padding. Tones: danger (Absent Rose, white text) and worked (Worked Green, knock text) for destructive and settle actions.
- **Hover / Focus / Active:** hover deepens to accent-hover (status tones brighten slightly); press scales to 0.99; focus is the global 2px accent outline at 2px offset; disabled drops to 40% opacity.
- **Quiet:** Paper fill, hairline border, ink-2 text; hover firms the border and darkens the text.
- **On the band:** a white pill (44px, band-coloured text) for the one primary band action; icon buttons and secondary band actions are 40px round or pill buttons on 10% white, rising to 12–16% on hover.

### Chips
- **Status selected:** tint fill, status-ink text, a 1px ring of the status colour at 45% (2px in the day sheet).
- **Count badge:** small Mist pill with a hairline ring and tabular figures.

### Cards / Containers
- **Corner Style:** 16px.
- **Background:** Paper, with group headers in Mist.
- **Shadow Strategy:** none (see The Hairline Rule).
- **Border:** 1px Hairline outside and between rows.
- **Internal Padding:** 14px × 16px rows.

### Inputs / Fields
- **Style:** 48px tall, Mist fill, 1px Hairline, 12px corners, 16px text, 14px side padding. ₹ inputs carry a ₹ prefix inside the field.
- **Focus:** border turns Receipt Indigo, fill lifts to Paper, plus a 4px accent ring at 15%.
- **Field:** a 14px medium ink-2 label above and an optional 13px ink-3 hint below, 6px apart.
- **Disabled:** 50% opacity.

### Navigation
- **Band nav (640px and up):** 15px medium links on the band; inactive in band-ink-2, hover adds 8% white; active is band-ink on 14% white, 8px corners.
- **Bottom nav (phones):** fixed 64px tab bar on Paper at 95% with backdrop blur and a top hairline; 12px labels under 21px line icons; active is Receipt Indigo with a 12% accent pill behind the icon and a heavier stroke.
- **Month picker:** a round pill with chevron buttons; `band` tone sits on 10% white, `ground` tone on Paper with a hairline.

### Status Glyph (signature)
A 20-unit SVG disc whose shape carries the meaning: Worked is a filled disc with a knock-coloured tick, Half is a ring with its left half filled, Absent is a ring struck through bottom-left to top-right, Off is a dashed ring, and unmarked is a faint centre dot. Colour comes from currentColor. Sizes run 13–26px.

### Today Control
A segmented radiogroup of the four glyphs on a Mist track: 40px square segments on phones, labelled segments from 640px. Tapping a status stamps it (see Stamp).

### Month Strip
One 9px bar per day of the month with 2px gaps, using the same code in compressed form: solid Worked, bottom-half-filled Half, outlined and struck Absent, outlined Off, a dot for unmarked, faint Hairline for upcoming. Today gets a 1.5px ink outline.

### Settled Receipt and PAID Seal
When a month is locked, the payable hero becomes a Paper receipt inside the band (16px top corners, perforated bottom edge) reading "Settled · Month", the money hero, and "Paid to Name", with the 88px Worked Green PAID seal (date beneath in small caps-height type) stamped at its top right.

### Stamp (motion)
A status tap or a settle runs the stamp: the disc scales 0.55 → 1.12 → 1 over 420ms, a currentColor ring expands and fades over 560ms, and the tick draws in over 380ms after 90ms. All use the house ease, cubic-bezier(0.16, 1, 0.3, 1). Sheets rise from the bottom (360ms) on phones and pop in (260ms) on desktop. Reduced-motion turns every one of these off.

### Sheet
A native dialog: bottom sheet on phones with a grabber, centred 30rem panel from 640px. 19px title, optional 14px ink-3 description, a round close button, scrollable body, and a hairline-topped footer that holds the primary action.

### Worker Avatar
A flat round payee disc with white initials (36% of its size), its colour picked by name hash from a fixed set of seven deep swatches. Archived workers are shown greyed at 45% opacity.

## Do's and Don'ts

### Do:
- **Do** put the ₹ payable figure first in any money context, in the money style (760 weight, 112% width, tabular).
- **Do** use the four-shape status code (filled disc, half disc, struck ring, dashed ring) everywhere a status appears, with solid colours on the ground and glow colours on the band.
- **Do** separate ground content with 1px Hairline rules: dashed between receipt line items, 2px ink above a total.
- **Do** continue the indigo band from the shell straight into a page's hero; the hero holds the date or name and the money.
- **Do** use Receipt Indigo as the only interactive colour on the ground, and the 2px accent outline for focus.
- **Do** run new screens through the theme tokens only, so light and dark both work without per-component overrides.
- **Do** gate every animation behind prefers-reduced-motion.

### Don't:
- **Don't** put drop shadows on cards or sections on the ground; shadows are for floating layers only, and always tinted with the ink (rgb 10 9 30).
- **Don't** signal status by colour alone or invent a second status vocabulary (pills, words in coloured boxes, coloured dots).
- **Don't** use raw Tailwind palette colours (slate, indigo-600, and so on) or hex values in components; use the named tokens. The seven avatar swatches are the only fixed hexes.
- **Don't** add small uppercase tracked labels or eyebrows above headings. Uppercase belongs only inside the PAID seal, where it is part of the stamp.
- **Don't** use the band for cards, buttons, or sections on the ground, and don't use a status colour as a button colour except for the danger and settle tones.
- **Don't** pad rows out for airiness; keep the roll call dense.
