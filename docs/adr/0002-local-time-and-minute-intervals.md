# Interpret bookings as local dates and half-open minute intervals

The booking contract specifies a calendar date and wall-clock times without a room time zone. Interpret them in the browser's local time and compare intervals on the same date as [start, end) in minutes since midnight. Adjacent bookings can share a boundary.

## Considered options

UTC instants would require choosing a reference time zone. A fixed 15-minute grid would hide valid openings such as 10:37–11:10.

## Consequences

Use 15-minute increments for shortcuts and preserve exact minutes for manual input and availability. Compare starts against the full current time, so at 10:00:30 the earliest possible start is 10:01. Changing browser time zones changes the interpretation of stored dates and times.
