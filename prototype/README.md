# Roomly UI study

**Decision — D (Quick schedule), selected on 2026-12-21.**

How can someone find 45 minutes after lunch and start a booking on desktop or mobile? D keeps A's day schedule and room context visible, adds B's available intervals for quick discovery and uses C's highlight to preview the proposed time before opening the dialog. A free interval can be longer than the proposed booking.

Run `npm ci` and `npm run prototype`. Open `/prototype/roomly?variant=D` on the printed origin. Compare A, B, C and D with the floating arrows. Try the 15:00 opening, open the highlighted proposal and select 45 minutes. Append `&demo=conflict` to simulate contention on creation.

This branch is a disposable design reference. Time is fixed at 10:20 and data lives in memory. Reimplement D on main with the agreed domain rules and API. Leave the comparison switcher and demo clock here.
