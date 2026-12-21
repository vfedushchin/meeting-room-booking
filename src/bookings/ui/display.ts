import { time, type Span } from "../domain/booking";
export const range = (interval: Span) =>
  time(interval.start) + " – " + time(interval.end);
export const duration = (minutes: number) =>
  [
    minutes >= 60 ? Math.floor(minutes / 60) + "h" : "",
    minutes % 60 ? (minutes % 60) + " min" : "",
  ]
    .filter(Boolean)
    .join(" ") || "0 min";
export const meetingTitle = (title?: string) => title || "Untitled meeting";
