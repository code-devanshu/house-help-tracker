# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
A single Indian household (the owner plus family members) tracking 2–5 house help: maids, cooks, drivers, gardeners. Family members on the admin list share one dataset, so everyone sees the same records. They mark attendance on a phone, usually once a day, and make occasional corrections. At month-end they review salary, record advances (deductions), pay, and lock the month.

## Product Purpose
Pay house help correctly every time. Each day is recorded as Worked, Half, Absent, or Off. Salary is calculated automatically from those records, so nobody needs spreadsheets or mental math. Success means marking takes seconds each day and the month-end payable amount is trusted without rechecking.

## Positioning
Built around how Indian households actually pay staff. Monthly salary is pro-rated by the days in the month, with a set number of paid offs. Some staff are paid per household member (for example a cook paid per person eating). One person can hold several linked roles. Advances are deducted from pay. A month is locked after payout.

## Operating Context
- Daily: open on a phone and confirm or adjust today for each worker. Past days that were never marked are auto-filled as Worked.
- Month-end: review payable amount and deductions, pay, lock the month, and optionally send a share link.
- Share link (`/share/[token]`, Hindi/English toggle) is read by the worker and by family members.
- Household page logs the household person count over time, which feeds per-person salaries.

## Capabilities and Constraints
- Next.js 16 App Router, React 19, Tailwind v4, NextAuth Google sign-in, Supabase blob sync. Data is kept in localStorage first and synced as one JSON blob.
- Terms: Worker, Shift entry (WORKED / HALF / ABSENT / OFF), Salary config (fixed or per-person), Paid-off allowance, Deduction, Month lock, Same-person link (`personId`), Archive.
- Currency is INR (₹). Months run calendar-based.
- Light and dark themes are both supported, via a theme toggle.

## Evidence on Hand
No testimonials, user counts, or metrics exist. None should be invented.

## Product Principles
1. Daily marking must be possible in a few taps, from one screen, for all workers.
2. Money must be legible: the payable amount and how it was derived should always be visible and believable.
3. Locked months are untouchable. Make the locked state obvious, and make unlocking a deliberate action.
4. Mobile first. Desktop is for review, not a requirement.
