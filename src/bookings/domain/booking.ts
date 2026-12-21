import { format, parseISO, addDays } from "date-fns";
import { z } from "zod";

export const dateSchema = z.iso.date();
const timeSchema = z.iso.time({
  precision: -1,
  error: "Invalid time. Enter hours and minutes.",
});
export const draftSchema = z.object({
  date: dateSchema,
  start: timeSchema,
  end: timeSchema,
  title: z.string().trim().max(100).optional(),
});
export const bookingSchema = draftSchema.extend({
  id: z.string().min(1),
  simulated: z.literal(true).optional(),
});
export type Booking = z.infer<typeof bookingSchema>;
export type Draft = z.infer<typeof draftSchema>;
export type Span = { start: number; end: number };
export const workingDay = { start: 9 * 60, end: 18 * 60 } as const;
export const bookingDuration = { min: 30, max: 120, preferred: 60 } as const;
export const shortcutStep = 15;
export const searchDays = 30;
export function containsInterval(outer: Span, inner: Span) {
  return outer.start <= inner.start && inner.end <= outer.end;
}
export function validDuration(size: number) {
  return size >= bookingDuration.min && size <= bookingDuration.max;
}
export const dayOf = (now: Date) => format(now, "yyyy-MM-dd");
export const shift = (day: string, days: number) =>
  dayOf(addDays(parseISO(day), days));
export const minutes = (value: string) =>
  Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
export const time = (minuteOfDay: number) =>
  [Math.floor(minuteOfDay / 60), minuteOfDay % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
export const span = (booking: Draft): Span => ({
  start: minutes(booking.start),
  end: minutes(booking.end),
});
export const lengthOf = (interval: Span) => interval.end - interval.start;
export function status(booking: Draft, now: Date) {
  const at = (value: string) => parseISO(booking.date + "T" + value);
  return at(booking.start) > now
    ? "Upcoming"
    : at(booking.end) > now
      ? "Ongoing"
      : "Past";
}
export type ScheduleContext = {
  bookings: readonly Booking[];
  now: Date;
  excludeBookingId?: string;
};
export function validate(
  draft: Draft,
  { bookings, now, excludeBookingId }: ScheduleContext,
) {
  const { start, end } = span(draft);
  if (start < workingDay.start || start > workingDay.end - bookingDuration.min)
    return {
      field: "start",
      message: `Choose a start between ${time(workingDay.start)} and ${time(workingDay.end - bookingDuration.min)}.`,
    } as const;
  if (end > workingDay.end || !validDuration(end - start))
    return {
      field: "end",
      message: `Choose ${bookingDuration.min}–${bookingDuration.max} minutes, ending by ${time(workingDay.end)}.`,
    } as const;
  if (parseISO(draft.date + "T" + draft.start) < now)
    return {
      field: "start",
      message: "Choose a time that has not passed.",
    } as const;
  if (
    bookings.some(
      (existing) =>
        existing.date === draft.date &&
        existing.id !== excludeBookingId &&
        minutes(existing.start) < end &&
        start < minutes(existing.end),
    )
  )
    return {
      field: "conflict",
      message: "Another booking overlaps this time.",
    } as const;
}
export function gaps(
  day: string,
  { bookings, now, excludeBookingId }: ScheduleContext,
) {
  const today = dayOf(now);
  if (day < today) return [];
  let cursor = Math.max(
    workingDay.start,
    day === today
      ? now.getHours() * 60 +
          now.getMinutes() +
          Number(!!(now.getSeconds() || now.getMilliseconds()))
      : 0,
  );
  const result: Span[] = [];
  for (const interval of bookings
    .filter(
      (booking) => booking.date === day && booking.id !== excludeBookingId,
    )
    .map(span)
    .sort((left, right) => left.start - right.start)) {
    if (interval.start - cursor >= bookingDuration.min)
      result.push({ start: cursor, end: interval.start });
    cursor = Math.max(cursor, interval.end);
  }
  if (workingDay.end - cursor >= bookingDuration.min)
    result.push({ start: cursor, end: workingDay.end });
  return result;
}
export function nextDay(day: string, context: ScheduleContext) {
  for (let i = 1; i <= searchDays; i++) {
    const candidate = shift(day, i);
    if (gaps(candidate, context).length) return candidate;
  }
}
export const suggest = (
  availableInterval: Span,
  start = availableInterval.start,
) => ({
  start,
  end: Math.min(start + bookingDuration.preferred, availableInterval.end),
});
export function alternatives(wanted: Span, free: Span[]) {
  const size = lengthOf(wanted);
  if (!validDuration(size)) return [];
  const distance = (start: number) => Math.abs(start - wanted.start);
  const nearest = free.flatMap((gap) => {
    if (lengthOf(gap) < size) return [];
    const start = Math.max(gap.start, Math.min(wanted.start, gap.end - size));
    if (start !== wanted.start) return [start];

    // A concurrent change may have reopened the rejected time before refresh.
    // Keep a single alternative per opening and never suggest the same time.
    const before = wanted.start - 1;
    const after = wanted.start + 1;
    if (before >= gap.start) return [before];
    if (after + size <= gap.end) return [after];
    return [];
  });
  return nearest
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, 3)
    .map((start) => ({ start, end: start + size }));
}
