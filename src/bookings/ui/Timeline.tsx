import { useEffect, useRef, useState } from "react";
import {
  Check,
  Layers,
  Users,
  PenTool,
  MessagesSquare,
  Plus,
  ArrowUpRight,
} from "lucide-react";
import {
  dayOf,
  lengthOf,
  span,
  status,
  suggest,
  time,
  type Booking,
  type Span,
} from "../domain/booking";
import { duration, range } from "../../shared/lib/display";

type Props = {
  day: string;
  now: Date;
  events: Booking[];
  free: Span[];
  selected?: Span;
  pick: (s: Span) => void;
  open: (s: Span | Booking) => void;
};
const pixelsPerMinute = 96 / 60;
const position = (s: Span, inset = 0, origin = 540) => ({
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
    24,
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
  selected,
  pick,
  open,
}: Props) {
  const preview = useRef<HTMLButtonElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number>();
  const clock = now.getHours() * 60 + now.getMinutes();
  const active = day === dayOf(now) && clock >= 540 && clock < 1080;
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
    if (el && el.getBoundingClientRect().top > innerHeight - 90)
      el.scrollIntoView({ block: "center" });
  }, [day]);
  const matches = (g: Span) =>
    !!selected && g.start <= selected.start && g.end >= selected.end;
  return (
    <>
      {free.length > 0 && (
        <div className="offers">
          {free.map((g) => (
            <button
              key={g.start}
              aria-pressed={matches(g)}
              onClick={() =>
                matches(g) && selected ? open(selected) : pick(suggest(g))
              }
            >
              <strong>{range(g)}</strong>
              <small>{duration(lengthOf(g))} free</small>
              {matches(g) ? <Check /> : <ArrowUpRight />}
            </button>
          ))}
        </div>
      )}
      {!events.length && free.length > 0 && (
        <small>No bookings yet. Choose a time below.</small>
      )}
      <section className="timeline" aria-label="Day schedule">
        <div className="grid">
          {Array.from({ length: 10 }, (_, i) => (
            <div key={i} className="hour" style={{ top: i * 96 }}>
              <span>{time(540 + i * 60)}</span>
            </div>
          ))}
          {free.map((g) => {
            const hint =
              hover !== undefined && hover >= g.start && hover < g.end
                ? suggest(g, hover)
                : undefined;
            function at(e: React.MouseEvent<HTMLButtonElement>) {
              const n =
                g.start +
                (e.clientY - e.currentTarget.getBoundingClientRect().top) /
                  pixelsPerMinute;
              let start = Math.round(n / 15) * 15;
              if (selected && matches(g)) {
                if (n < selected.start && start >= selected.start) start -= 15;
                if (n >= selected.end) start = Math.max(start, selected.end);
              }
              return Math.max(g.start, Math.min(g.end - 30, start));
            }
            return (
              <button
                className={matches(g) ? "gap selected" : "gap"}
                key={g.start}
                style={position(g)}
                onPointerMove={(e) => {
                  if (e.pointerType === "mouse") setHover(at(e));
                }}
                onPointerLeave={() => setHover(undefined)}
                onClick={(e) => {
                  setHover(undefined);
                  pick(suggest(g, e.detail ? at(e) : g.start));
                }}
              >
                <span
                  className={hint ? "gapPreview" : undefined}
                  style={hint ? hoverPosition(hint, g, selected) : undefined}
                >
                  <Plus />
                  {hint
                    ? "Book " + range(hint)
                    : range(g) + " · " + duration(lengthOf(g)) + " free"}
                </span>
              </button>
            );
          })}
          {events.map((b, i) => {
            const Icon = [Users, Layers, PenTool, MessagesSquare][i % 4]!;
            const state = status(b, now);
            return (
              <button
                key={b.id}
                className={
                  "meeting color" +
                  ((i % 4) + 1) +
                  (state === "Ended" ? " past" : "")
                }
                style={position(span(b), 2)}
                onClick={() => open(b)}
              >
                <i>
                  <Icon />
                </i>
                <div>
                  <strong>{b.title || "Untitled meeting"}</strong>
                  <small>{range(span(b))}</small>
                </div>
                <span>
                  {state === "Upcoming" ? duration(lengthOf(span(b))) : state}
                </span>
              </button>
            );
          })}
          {selected && (
            <button
              className="proposal"
              ref={preview}
              style={position(selected, 2)}
              onClick={() => open(selected)}
            >
              <Check />
              {range(selected)} · Book room
            </button>
          )}
          {active && (
            <div
              ref={marker}
              className="now"
              style={{ top: (clock - 540) * pixelsPerMinute }}
            >
              <span>{time(clock)}</span>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
