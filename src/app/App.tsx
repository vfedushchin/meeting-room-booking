import { BookingDialog } from "../bookings/ui/BookingDialog";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { DayPicker } from "react-day-picker";
import { format, parseISO } from "date-fns";
import * as Popover from "@radix-ui/react-popover";
import { toast, Toaster } from "sonner";
import {
  Globe2,
  CalendarCheck2,
  Plus,
  Ellipsis,
  Clock3,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
} from "lucide-react";
import { schedule, reset } from "../bookings/api/bookings";
import {
  dayOf,
  dateSchema,
  shift,
  gaps,
  nextDay,
  span,
  lengthOf,
  suggest,
  type Booking,
  type Span,
} from "../bookings/domain/booking";
import { Timeline } from "../bookings/ui/Timeline";
import { useNow } from "../shared/lib/useNow";
import { Confirm } from "../shared/ui/Confirm";
import { duration, range } from "../shared/lib/display";
import { storageKey } from "../mocks/storage";
import room from "./room.svg";
import "react-day-picker/style.css";
import "./styles.css";
import styles from "./App.module.css";

function currentDay() {
  return (
    dateSchema.safeParse(new URLSearchParams(location.search).get("date"))
      .data ?? dayOf(new Date())
  );
}
function Summary({ events }: { events: Booking[] }) {
  const booked = events.reduce((sum, b) => sum + lengthOf(span(b)), 0);
  return (
    <section className="stats">
      <h3>Day overview</h3>
      <div className="meter">
        <div style={{ width: booked / 5.4 + "%" }} />
      </div>
      {Object.entries({
        Meetings: events.length,
        Booked: duration(booked),
        Free: duration(540 - booked),
      }).map(([name, value]) => (
        <div key={name} className="row">
          <small>{name}</small>
          <strong>{value}</strong>
        </div>
      ))}
    </section>
  );
}
export function App() {
  const now = useNow();
  const [day, setDay] = useState(currentDay);
  const [selection, pick] = useState<Span>();
  const [editing, open] = useState<Span | Booking>();
  const [calendar, setCalendar] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const client = useQueryClient();
  const query = useQuery(schedule(day));
  const events = query.data;
  const free = gaps(day, events ?? [], now);
  const chosen =
    selection &&
    free.some((g) => g.start <= selection.start && g.end >= selection.end)
      ? selection
      : undefined;
  const first = events && free[0] ? (chosen ?? suggest(free[0])) : undefined;
  const search = useQuery({
    ...schedule(shift(day, 1), shift(day, 30)),
    enabled: !!events && !first,
  });
  const next = search.data && nextDay(day, search.data, now);
  function go(d: string) {
    setDay(d);
    pick(undefined);
    setCalendar(false);
  }
  useEffect(() => {
    const url = new URL(location.href);
    url.searchParams.set("date", day);
    history.replaceState(null, "", url);
  }, [day]);
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (e.key === storageKey || e.key === null)
        void client.invalidateQueries();
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [client]);
  const restore = useMutation({
    mutationFn: reset,
    onSuccess: () => {
      go(dayOf(new Date()));
      void client.invalidateQueries();
      toast.success("Demo data reset");
    },
    onError: (e) => toast.error(e.message),
  });
  const picker = (
    <DayPicker
      key={day}
      mode="single"
      required
      weekStartsOn={1}
      selected={parseISO(day)}
      defaultMonth={parseISO(day)}
      onSelect={(d) => go(dayOf(d))}
      showOutsideDays
    />
  );
  return (
    <>
      <header>
        <div className="wrap row">
          <div className="logo">
            <i>
              <CalendarCheck2 />
            </i>
            Roomly
          </div>
          <strong className="roomName">Boardroom A</strong>
          <div className="tools">
            <small>
              <Globe2 />
              Local time
            </small>
            <button
              className="primary create"
              disabled={!first}
              onClick={() => first && open(first)}
            >
              <Plus />
              {chosen ? "Book " + range(chosen) : "New booking"}
            </button>
            <Popover.Root>
              <Popover.Trigger aria-label="Demo options">
                <Ellipsis />
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content className={styles.popover} align="end">
                  <Popover.Close
                    disabled={restore.isPending}
                    onClick={() => setConfirm(true)}
                  >
                    Reset demo data
                  </Popover.Close>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </div>
        </div>
      </header>
      <main className="wrap">
        <aside>
          <section className="info">
            <img src={room} alt="" />
            <div>
              <h2>Boardroom A</h2>
              <small>
                <Clock3 />
                09:00 – 18:00
              </small>
            </div>
          </section>
          <section className="calendar">{picker}</section>
          {events && <Summary events={events} />}
        </aside>
        <article>
          <div className="datebar row">
            <Popover.Root open={calendar} onOpenChange={setCalendar}>
              <Popover.Trigger className="date">
                <CalendarDays />
                {format(parseISO(day), "EEEE, MMMM d")}
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  collisionPadding={4}
                  className={styles.popover}
                >
                  {picker}
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
            <div className="controls">
              <button onClick={() => go(dayOf(now))}>Today</button>
              <button
                aria-label="Previous day"
                onClick={() => go(shift(day, -1))}
              >
                <ChevronLeft />
              </button>
              <button aria-label="Next day" onClick={() => go(shift(day, 1))}>
                <ChevronRight />
              </button>
            </div>
          </div>
          {query.isPending && (
            <section
              role="status"
              className="skeleton"
              aria-label="Loading schedule"
            />
          )}
          {query.isError && (
            <section role="alert" className={styles.message}>
              {query.error.message}
              <button onClick={() => query.refetch()}>Retry</button>
            </section>
          )}
          {events && !first && (
            <section className={styles.message} aria-live="polite">
              {day < dayOf(now) ? "Past date" : "No availability left"}
              {search.isPending ? (
                "Searching…"
              ) : search.isError ? (
                <button onClick={() => search.refetch()}>Retry search</button>
              ) : next ? (
                <button onClick={() => go(next)}>
                  Next opening · {format(parseISO(next), "MMM d")}
                  <ChevronRight />
                </button>
              ) : (
                "No opening in the next 30 days."
              )}
            </section>
          )}
          {events && (
            <Timeline
              day={day}
              now={now}
              events={events}
              free={free}
              selected={chosen}
              pick={pick}
              open={open}
            />
          )}
        </article>
      </main>
      {confirm && (
        <Confirm
          title="Reset demo data?"
          body="Replace all Roomly bookings with the initial schedule."
          action="Reset"
          close={() => setConfirm(false)}
          confirm={() => restore.mutate()}
        />
      )}
      {editing && (
        <BookingDialog
          day={day}
          now={now}
          item={editing}
          close={(target) => {
            open(undefined);
            if (target) go(target);
          }}
        />
      )}
      <Toaster />
    </>
  );
}
