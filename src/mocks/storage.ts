import {
  bookingSchema,
  workingDay,
  bookingDuration,
  shift,
  time,
  type Booking,
} from "../bookings/domain/booking";
export const storageKey = "roomly.bookings.v1";
export function write(items: Booking[]) {
  localStorage.setItem(storageKey, JSON.stringify(items));
}
export function read(today: string) {
  const raw = localStorage.getItem(storageKey);
  if (raw !== null) return bookingSchema.array().parse(JSON.parse(raw));
  const items: Booking[] = [];
  function add(offset: number, start: number, end: number, title: string) {
    items.push({
      id: crypto.randomUUID(),
      date: shift(today, offset),
      start: time(start),
      end: time(end),
      title,
    });
  }
  add(0, 570, 600, "Daily standup");
  add(0, 660, 750, "Product planning");
  add(0, 840, 900, "Design review");
  add(0, 975, 1020, "1:1 meeting");
  for (const n of [-1, 1]) {
    add(n, 570, 600, "Daily standup");
    add(n, 810, 870, "Team sync");
  }
  for (
    let n: number = workingDay.start;
    n < workingDay.end;
    n += bookingDuration.max
  )
    add(3, n, Math.min(n + bookingDuration.max, workingDay.end), "Workshop");
  write(items);
  return items;
}

export function subscribeToBookings(onChange: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) onChange();
  }
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
