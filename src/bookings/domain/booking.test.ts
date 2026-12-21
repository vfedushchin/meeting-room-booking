import { fullDay } from "../../test/fullDay";
import { it, expect } from "vitest";
import {
  validate,
  gaps,
  shift,
  nextDay,
  time,
  status,
  draftSchema,
  suggest,
  alternatives,
} from "./booking";
const date = "2026-12-26",
  now = new Date(2026, 11, 26, 10, 0, 30);
const b = (start: number, end: number, id = "a") => ({
  date,
  start: time(start),
  end: time(end),
  id,
});
const early = new Date(2026, 11, 26, 8);
it.each([29, 30, 120, 121])("checks %i minutes", (n) =>
  expect(!validate(b(540, 540 + n), { bookings: [], now: early })).toBe(
    n === 30 || n === 120,
  ),
);
it("accepts weekend endpoints and rejects outside hours", () => {
  expect(validate(b(1050, 1080), { bookings: [], now: early })).toBeUndefined();
  for (const x of [b(539, 600), b(1050, 1081), b(600, 600)])
    expect(validate(x, { bookings: [], now: early })).toBeDefined();
  expect(
    draftSchema.safeParse({ ...b(600, 660), start: "25:00" }).success,
  ).toBe(false);
});
it("excludes self but checks other meetings on moves", () => {
  const list = [b(600, 660)];
  expect(validate(b(660, 690), { bookings: list, now: early })).toBeUndefined();
  expect(
    validate(b(610, 650), {
      bookings: list,
      now: early,
      excludeBookingId: "a",
    }),
  ).toBeUndefined();
  expect(
    validate(b(610, 650), { bookings: list, now: early, excludeBookingId: "b" })
      ?.field,
  ).toBe("conflict");
  expect(
    validate(
      { ...b(610, 650), date: shift(date, 1) },
      { bookings: list, now: early, excludeBookingId: "b" },
    ),
  ).toBeUndefined();
});
it("uses seconds and exact boundaries", () => {
  expect(status(b(600, 660), now)).toBe("Ongoing");
  expect(status(b(540, 600), now)).toBe("Past");
  expect(validate(b(600, 660), { bookings: [], now })).toBeDefined();
  expect(gaps(date, { bookings: [], now })).toEqual([
    { start: 601, end: 1080 },
  ]);
  expect(gaps(date, { bookings: [b(600, 637), b(670, 720)], now })[0]).toEqual({
    start: 637,
    end: 670,
  });
  expect(gaps(shift(date, -1), { bookings: [], now })).toEqual([]);
});
it("finds the next opening and preserves duration", () => {
  const full = fullDay(date);
  expect(gaps(date, { bookings: full, now })).toEqual([]);
  expect(nextDay(shift(date, -1), { bookings: full, now: early })).toBe(
    shift(date, 1),
  );
  expect(suggest({ start: 900, end: 975 })).toEqual({ start: 900, end: 960 });
  expect(
    alternatives({ start: 900, end: 945 }, [{ start: 945, end: 990 }]),
  ).toEqual([{ start: 945, end: 990 }]);
});
it("stops after 30 days when all openings are shorter than 30 minutes", () => {
  const list = Array.from({ length: 30 }, (_, i) =>
    fullDay(shift(date, i + 1)),
  ).flat();
  expect(nextDay(date, { bookings: list, now })).toBeUndefined();
});
it("offers the closest fitting start per distinct gap", () => {
  expect(
    alternatives({ start: 600, end: 630 }, [
      { start: 630, end: 720 },
      { start: 960, end: 1080 },
    ]),
  ).toEqual([
    { start: 630, end: 660 },
    { start: 960, end: 990 },
  ]);
});

it("offers at most one different time in a reopened interval", () => {
  const wanted = { start: 600, end: 660 };
  expect(
    alternatives(wanted, [
      { start: 540, end: 780 },
      { start: 840, end: 960 },
    ]),
  ).toEqual([
    { start: 599, end: 659 },
    { start: 840, end: 900 },
  ]);
  expect(alternatives(wanted, [{ start: 595, end: 665 }])).toEqual([
    { start: 599, end: 659 },
  ]);
  expect(alternatives(wanted, [wanted])).toEqual([]);
});
