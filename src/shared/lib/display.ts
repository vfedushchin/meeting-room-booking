import { time, type Span } from "../../bookings/domain/booking";
export const range = (s: Span) => time(s.start) + " – " + time(s.end);
export const duration = (v: number) =>
  [v >= 60 ? Math.floor(v / 60) + "h" : "", v % 60 ? (v % 60) + " min" : ""]
    .filter(Boolean)
    .join(" ") || "0 min";
