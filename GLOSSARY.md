# Meeting room booking

The schedule covers one meeting room on a selected calendar date. All times are local to the person viewing the schedule.

## Language

**Working day** — The period from 09:00 to 18:00 on any calendar date, including weekends.

**Booking** — An interval reserved for a meeting within one **working day**, lasting from 30 minutes to 2 hours inclusive.
_Avoid_ — Slot, request.

**Booking conflict** — An overlap between two distinct **bookings** on the same date. One **booking** may start exactly when another ends.

**Available interval** — A continuous period within a **working day** that starts at or after the current time, lasts at least 30 minutes and overlaps no **booking**. It may accommodate several consecutive **bookings**.

**Upcoming booking** — A **booking** whose start time is still in the future.

**Ongoing booking** — A **booking** that has started and has yet to end.

**Past booking** — A **booking** whose end time has been reached.
