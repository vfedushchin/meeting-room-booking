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
export const bookingSchema = draftSchema.extend({ id: z.string().min(1) });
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
export const shift = (day: string, n: number) =>
  dayOf(addDays(parseISO(day), n));
export const minutes = (s: string) =>
  Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
export const time = (n: number) =>
  [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, "0")).join(":");
export const span = (b: Draft): Span => ({
  start: minutes(b.start),
  end: minutes(b.end),
});
export const lengthOf = (s: Span) => s.end - s.start;
export function status(b: Draft, now: Date) {
  const at = (t: string) => parseISO(b.date + "T" + t);
  return at(b.start) > now ? "Upcoming" : at(b.end) > now ? "Ongoing" : "Past";
}
export function validate(b: Draft, list: Booking[], now: Date, id?: string) {
  const { start, end } = span(b);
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
  if (parseISO(b.date + "T" + b.start) < now)
    return {
      field: "start",
      message: "Choose a time that has not passed.",
    } as const;
  if (
    list.some(
      (x) =>
        x.date === b.date &&
        x.id !== id &&
        minutes(x.start) < end &&
        start < minutes(x.end),
    )
  )
    return {
      field: "conflict",
      message: "Another booking overlaps this time.",
    } as const;
}
export function gaps(day: string, list: Booking[], now: Date, id?: string) {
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
  for (const b of list
    .filter((x) => x.date === day && x.id !== id)
    .map(span)
    .sort((a, b) => a.start - b.start)) {
    if (b.start - cursor >= bookingDuration.min)
      result.push({ start: cursor, end: b.start });
    cursor = Math.max(cursor, b.end);
  }
  if (workingDay.end - cursor >= bookingDuration.min)
    result.push({ start: cursor, end: workingDay.end });
  return result;
}
export function nextDay(day: string, list: Booking[], now: Date) {
  for (let i = 1; i <= searchDays; i++) {
    const d = shift(day, i);
    if (gaps(d, list, now).length) return d;
  }
}
export const suggest = (g: Span, start = g.start) => ({
  start,
  end: Math.min(start + bookingDuration.preferred, g.end),
});
export function alternatives(wanted: Span, free: Span[]) {
  const size = lengthOf(wanted);
  if (!validDuration(size)) return [];
  const nearest = free
    .filter((g) => lengthOf(g) >= size)
    .map((g) => Math.max(g.start, Math.min(wanted.start, g.end - size)));
  return nearest
    .sort((a, b) => Math.abs(a - wanted.start) - Math.abs(b - wanted.start))
    .slice(0, 3)
    .map((start) => ({ start, end: start + size }));
}
