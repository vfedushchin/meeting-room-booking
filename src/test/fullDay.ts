import { time } from "../bookings/domain/booking";
export function fullDay(date: string) {
  return [540, 660, 780, 900, 1020].map((n) => ({
    id: date + "-" + n,
    date,
    start: time(n),
    end: time(Math.min(n + 120, 1080)),
  }));
}
