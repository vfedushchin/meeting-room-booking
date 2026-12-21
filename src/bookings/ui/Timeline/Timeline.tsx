import styles from "./Timeline.module.css";
import { useEffect, useRef, useState } from "react";
import {
  CircleDashed,
  Layers,
  Users,
  PenTool,
  MessagesSquare,
  Plus,
  ArrowUpRight,
} from "lucide-react";
import {
  dayOf,
  workingDay,
  bookingDuration,
  shortcutStep,
  containsInterval,
  lengthOf,
  span,
  status,
  suggest,
  time,
  type Booking,
  type Span,
} from "../../domain/booking";
import { duration, range, meetingTitle } from "../display";

type Props = {
  day: string;
  now: Date;
  events: Booking[];
  free: Span[];
  autoScroll: boolean;
  unavailable: boolean;
  selected?: Span;
  pick: (s: Span) => void;
  open: (s: Span | Booking) => void;
};
const hourHeight = 96;
const pixelsPerMinute = hourHeight / 60;
const hours = lengthOf(workingDay) / 60;
const position = (s: Span, inset = 0, origin: number = workingDay.start) => ({
  top: (s.start - origin) * pixelsPerMinute + inset,
  height: lengthOf(s) * pixelsPerMinute - 2 * inset,
});
// Only the visible strip is shortened. Clicking still selects the full suggestion.
function hoverPosition(hint: Span, gap: Span, selected?: Span) {
  if (!selected || hint.end <= selected.start || hint.start >= selected.end)
    return position(hint, 0, gap.start);
  const before = hint.start < selected.start;
  const edge = before ? selected.start : selected.end;
  const height = Math.max(
    shortcutStep * pixelsPerMinute,
    (before ? edge - hint.start : hint.end - edge) * pixelsPerMinute,
  );
  return {
    top: (edge - gap.start) * pixelsPerMinute - (before ? height : 0),
    height,
  };
}

export function Timeline({
  day,
  now,
  events,
  free,
  autoScroll,
  unavailable,
  selected,
  pick,
  open,
}: Props) {
  const preview = useRef<HTMLButtonElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number>();
  const clock = now.getHours() * 60 + now.getMinutes();
  const active =
    day === dayOf(now) && clock >= workingDay.start && clock < workingDay.end;
  useEffect(() => {
    const el = preview.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.bottom > innerHeight - 85 || rect.top < 0)
      el.scrollIntoView({
        block: "center",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }, [selected]);
  useEffect(() => {
    const el = marker.current;
    if (autoScroll && el && el.getBoundingClientRect().top > innerHeight - 90)
      el.scrollIntoView({ block: "center" });
  }, [day, autoScroll]);
  const matches = (gap: Span) => !!selected && containsInterval(gap, selected);
  return (
    <>
      {free.length > 0 && (
        <div className={styles.offers}>
          {free.map((gap) => (
            <button
              key={gap.start}
              aria-pressed={matches(gap)}
              onClick={() =>
                matches(gap) && selected ? open(selected) : pick(suggest(gap))
              }
            >
              <strong>{range(gap)}</strong>
              {matches(gap) ? (
                <>
                  <small>Not booked yet</small>
                  <CircleDashed aria-hidden="true" />
                </>
              ) : (
                <>
                  <small>{duration(lengthOf(gap))} free</small>
                  <ArrowUpRight aria-hidden="true" />
                </>
              )}
            </button>
          ))}
        </div>
      )}
      {!events.length && free.length > 0 && (
        <small>No bookings yet. Choose a time below.</small>
      )}
      <section className={styles.timeline} aria-label="Day schedule">
        <div className={styles.grid} style={{ height: hours * hourHeight }}>
          {day <= dayOf(now) && (
            <div
              className={styles.elapsed}
              aria-hidden="true"
              style={{
                height:
                  day < dayOf(now)
                    ? "100%"
                    : Math.max(
                        0,
                        Math.min(
                          hours * hourHeight,
                          (clock - workingDay.start) * pixelsPerMinute,
                        ),
                      ),
              }}
            />
          )}
          {Array.from({ length: hours + 1 }, (_, i) => (
            <div
              key={i}
              className={styles.hour}
              data-full-hour={i < hours || undefined}
              style={{
                top: i * hourHeight,
                height: i < hours ? hourHeight : 0,
              }}
            >
              <span>{time(workingDay.start + i * 60)}</span>
            </div>
          ))}
          {free.map((gap) => {
            const hint =
              hover !== undefined && hover >= gap.start && hover < gap.end
                ? suggest(gap, hover)
                : undefined;
            function at(e: React.MouseEvent<HTMLButtonElement>) {
              const pointerMinute =
                gap.start +
                (e.clientY - e.currentTarget.getBoundingClientRect().top) /
                  pixelsPerMinute;
              let start =
                Math.round(pointerMinute / shortcutStep) * shortcutStep;
              if (selected && matches(gap)) {
                if (pointerMinute < selected.start && start >= selected.start)
                  start -= shortcutStep;
                if (pointerMinute >= selected.end)
                  start = Math.max(start, selected.end);
              }
              return Math.max(
                gap.start,
                Math.min(gap.end - bookingDuration.min, start),
              );
            }
            return (
              <button
                data-testid="free-interval"
                className={
                  matches(gap) ? `${styles.gap} ${styles.selected}` : styles.gap
                }
                key={gap.start}
                style={position(gap)}
                onPointerMove={(e) => {
                  if (e.pointerType === "mouse") setHover(at(e));
                }}
                onPointerLeave={() => setHover(undefined)}
                onClick={(e) => {
                  setHover(undefined);
                  pick(suggest(gap, e.detail ? at(e) : gap.start));
                }}
              >
                <span
                  className={hint ? styles.gapPreview : undefined}
                  style={hint ? hoverPosition(hint, gap, selected) : undefined}
                >
                  <Plus />
                  {hint
                    ? "Book " + range(hint)
                    : range(gap) + " · " + duration(lengthOf(gap)) + " free"}
                </span>
              </button>
            );
          })}
          {events.map((booking, i) => {
            const Icon = [Users, Layers, PenTool, MessagesSquare][i % 4]!;
            const state = status(booking, now);
            return (
              <button
                disabled={unavailable || booking.simulated}
                key={booking.id}
                className={[
                  styles.meeting,
                  styles["color" + ((i % 4) + 1)],
                  state === "Past" && styles.past,
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={position(span(booking), 2)}
                onClick={() => open(booking)}
              >
                <i>
                  <Icon />
                </i>
                <div>
                  <strong>{meetingTitle(booking.title)}</strong>
                  <small>{range(span(booking))}</small>
                </div>
                <span>
                  {state === "Upcoming"
                    ? duration(lengthOf(span(booking)))
                    : state === "Past"
                      ? "Ended"
                      : state}
                </span>
              </button>
            );
          })}
          {selected && (
            <button
              className={styles.proposal}
              ref={preview}
              style={position(selected, 2)}
              onClick={() => open(selected)}
            >
              <CircleDashed aria-hidden="true" />
              <span className={styles.proposalCopy}>
                <span>{range(selected)} · Book room</span>
                <small>Not booked yet</small>
              </span>
            </button>
          )}
          {active && (
            <div
              ref={marker}
              className={styles.now}
              style={{ top: (clock - workingDay.start) * pixelsPerMinute }}
            >
              <span>{time(clock)}</span>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
