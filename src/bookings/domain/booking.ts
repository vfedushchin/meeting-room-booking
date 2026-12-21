import { format, parseISO, addDays } from "date-fns";
import { z } from "zod";

export const dateSchema = z.iso.date();
const timeSchema = z.iso.time({ precision: -1 });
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
  return at(b.start) > now ? "Upcoming" : at(b.end) > now ? "Ongoing" : "Ended";
}
export function validate(b: Draft, list: Booking[], now: Date, id?: string) {
  const { start, end } = span(b);
  if (start < 540 || start >= 1080)
    return {
      field: "start",
      message: "Choose a start between 09:00 and 17:30.",
    } as const;
  if (end <= start || end > 1080 || end - start < 30 || end - start > 120)
    return {
      field: "end",
      message: "Choose 30–120 minutes, ending by 18:00.",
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
    540,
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
    if (b.start - cursor >= 30) result.push({ start: cursor, end: b.start });
    cursor = Math.max(cursor, b.end);
  }
  if (1080 - cursor >= 30) result.push({ start: cursor, end: 1080 });
  return result;
}
export function nextDay(day: string, list: Booking[], now: Date) {
  for (let i = 1; i <= 30; i++) {
    const d = shift(day, i);
    if (gaps(d, list, now).length) return d;
  }
}
export const suggest = (g: Span, start = g.start) => ({
  start,
  end: Math.min(start + 60, g.end),
});
export function alternatives(wanted: Span, free: Span[]) {
  const size = lengthOf(wanted);
  if (size < 30 || size > 120) return [];
  const nearest = free
    .filter((g) => lengthOf(g) >= size)
    .map((g) => Math.max(g.start, Math.min(wanted.start, g.end - size)));
  return nearest
    .sort((a, b) => Math.abs(a - wanted.start) - Math.abs(b - wanted.start))
    .slice(0, 3)
    .map((start) => ({ start, end: start + size }));
}
