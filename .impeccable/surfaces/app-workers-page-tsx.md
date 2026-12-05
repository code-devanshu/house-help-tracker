---
version: 1
slug: "app-workers-page-tsx"
primary_target: "app/workers/page.tsx"
related_targets: ["app/workers/[workerId]/page.tsx"]
---

# Workers surface (list + worker detail)

Scope: /workers (roll-call list) and /workers/[workerId] (worker month). Visitor mode: Operate.
Audience/job: a family member on a phone, once a day, confirming who came today. At month-end, they review ₹ payable, log advances, and lock the month.
Constraints: data model, sync, share, and salary maths stay unchanged. Light and dark themes. Mobile first.

## Direction contract

THESIS: Money and today are the hero. Every worker shows today's mark and the ₹ payable figure up front, the way a UPI success screen shows the amount. This replaces the default arrangement of a name list that you drill into, with salary forms stacked above the calendar.

OWN-WORLD: The shell is a committed deep-indigo band with white type. The working ground is a cool off-white in light mode and indigo-black in dark mode. Hairline 1px rules replace boxed shadow cards. ₹ figures use heavy tabular numerals. Status is one code used everywhere: Worked is a filled green disc, Half is a half-filled amber disc, Absent is a struck rose ring, Off is a hollow slate ring. Shape carries the meaning even without colour.

STORY: The visitor opens Workers and sees the band with today's date and how many workers are marked. They tap one status per worker and see this month's ₹ total. Tapping a worker opens the month: the ₹ payable hero first, then the calendar, then the breakdown and advances. A locked month reads as a Settled receipt.

FIRST VIEWPORT: The indigo band holds today's date (large), "3 of 4 marked", and this month's ₹ total in heavy numerals. Below it are roll-call rows: avatar, name, a 4-glyph segmented status control on the right, and a thin month strip with "₹8,400 so far" underneath. The primary action is the status tap on each row. Add worker is a quiet band action.

FORM: Paid receipt (UPI payment-success grammar), candidate 5 of 7, seed 8167ef79. Signature move: a status tap stamps it, with the check drawing in and the disc scaling 0.6→1 with a ring pulse. Locking a month turns the payable hero into a Settled receipt with a paid-on stamp. Raises: shape-coded states (from emission-line rail); dense rows with no whitespace inflation (from Japanese high-density); one complete state per step in the day sheet (from vertical feed); one code per status everywhere (from catalog sleeve); hairline-rule discipline (from centre rail); rank by weight, not size (from timetable rack).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
