import { BookingDialog } from "../bookings/ui/BookingDialog";
import { useState, useEffect, useRef, type MouseEvent } from "react";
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
import { schedule, refreshSchedules } from "../bookings/api/queries";
import { reset } from "../bookings/api/bookings";
import {
  dayOf,
  workingDay,
  containsInterval,
  searchDays,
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
import { duration, range } from "../bookings/ui/display";

import { DemoBanner, demoScenarios } from "./DemoBanner";
import { demoModes, getDemoMode } from "../shared/lib/demo";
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
function demoLink(mode: (typeof demoModes)[number], day: string) {
  const url = new URL(location.href);
  url.searchParams.set("demo", mode);
  url.searchParams.set("date", day);
  return url.href;
}
function LocalClock() {
  const now = useNow(1000);
  const localTime = format(now, "HH:mm:ss");
  return (
    <div className={styles.localClock}>
      <Globe2 aria-hidden="true" />
      <div>
        <small>Local time</small>
        <time dateTime={localTime}>{localTime}</time>
      </div>
    </div>
  );
}
function Summary({ events }: { events: Booking[] }) {
  const booked = events.reduce((sum, b) => sum + lengthOf(span(b)), 0);
  return (
    <section className={styles.stats}>
      <h3>Day overview</h3>
      <div className={styles.meter}>
        <div style={{ width: (100 * booked) / lengthOf(workingDay) + "%" }} />
      </div>
      {Object.entries({
        Meetings: events.length,
        Booked: duration(booked),
        Free: duration(lengthOf(workingDay) - booked),
      }).map(([name, value]) => (
        <div key={name} className="row">
          <small>{name}</small>
          <strong>{value}</strong>
        </div>
      ))}
    </section>
  );
}
export function App({ exitDemo }: { exitDemo?: () => void }) {
  const now = useNow();
  const demo = getDemoMode();
  const dateButton = useRef<HTMLButtonElement>(null);
  const [day, setDay] = useState(currentDay);
  const [month, setMonth] = useState(() => parseISO(day));
  const [selection, pick] = useState<Span>();
  const [editing, open] = useState<Span | Booking>();
  const [calendar, setCalendar] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [demoOptions, setDemoOptions] = useState(false);
  const [timelineReset, setTimelineReset] = useState(0);
  const [autoScroll, setAutoScroll] = useState(true);
  const client = useQueryClient();
  const query = useQuery(schedule(day));
  const events = query.data;
  const free = query.isError ? [] : gaps(day, { bookings: events ?? [], now });
  const chosen =
    selection && free.some((g) => containsInterval(g, selection))
      ? selection
      : undefined;
  const proposedBooking =
    events && free[0] ? (chosen ?? suggest(free[0])) : undefined;
  // Old demo links may point months into the past. Search from today in that case.
  const searchAfter = demo && day < dayOf(now) ? shift(dayOf(now), -1) : day;
  const search = useQuery({
    ...schedule(shift(searchAfter, 1), shift(searchAfter, searchDays)),
    enabled: !!events && !query.isError && !proposedBooking,
  });
  const next =
    !search.isError &&
    search.data &&
    nextDay(searchAfter, { bookings: search.data, now });
  function go(d: string, scroll = true) {
    setAutoScroll(scroll);
    setDay(d);
    setMonth(parseISO(d));
    pick(undefined);
    setCalendar(false);
  }
  function goHome(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    history.replaceState(history.state, "", event.currentTarget.href);
    const today = dayOf(new Date());
    if (demo) {
      exitDemo?.();
      const options = schedule(today);
      void client.cancelQueries({ queryKey: options.queryKey, exact: true });
      void client.prefetchQuery({ ...options, staleTime: 0 });
    }
    go(today, false);
    open(undefined);
    setConfirm(false);
    setDemoOptions(false);
    setTimelineReset((value) => value + 1);
    toast.dismiss();
  }
  useEffect(() => {
    const url = new URL(location.href);
    if (!url.search && day === dayOf(new Date())) return;
    url.searchParams.set("date", day);
    history.replaceState(null, "", url);
  }, [day]);
  const restore = useMutation({
    mutationFn: reset,
    networkMode: "always",
    retry: false,
    onSuccess: () => {
      go(dayOf(new Date()));
      void refreshSchedules(client);
      toast.success("Demo data reset");
    },
    onError: (e) => toast.error(e.message),
  });
  const picker = (
    <DayPicker
      mode="single"
      required
      weekStartsOn={1}
      selected={parseISO(day)}
      month={month}
      onMonthChange={setMonth}
      onSelect={(d) => go(dayOf(d))}
      showOutsideDays
    />
  );
  return (
    <>
      <header className={styles.header}>
        <div className={`${styles.wrap} row`}>
          <a
            className={styles.logo}
            href={import.meta.env.BASE_URL}
            aria-label="Roomly home"
            onClick={goHome}
          >
            <i aria-hidden="true">
              <CalendarCheck2 />
            </i>
            Roomly
          </a>
          <strong className={styles.roomName}>Boardroom A</strong>
          <div className={styles.tools}>
            <LocalClock />
            <button
              className={`primary ${styles.create}`}
              disabled={!proposedBooking}
              onClick={() => proposedBooking && open(proposedBooking)}
            >
              <Plus />
              {chosen ? "Book " + range(chosen) : "New booking"}
            </button>
            <Popover.Root open={demoOptions} onOpenChange={setDemoOptions}>
              <Popover.Trigger aria-label="Demo options">
                <Ellipsis />
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  className={`${styles.popover} ${styles.demoMenu}`}
                  align="end"
                  collisionPadding={8}
                  aria-label="Demo options"
                >
                  {demoModes.map((mode) => (
                    <a
                      key={mode}
                      href={demoLink(mode, day)}
                      aria-current={demo === mode ? "true" : undefined}
                    >
                      {demoScenarios[mode].title}
                    </a>
                  ))}
                  <hr />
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
      {demo && (
        <div className={styles.wrap}>
          <DemoBanner
            mode={demo}
            onExit={goHome}
            unavailable={!!events && !query.isError && !proposedBooking}
            onChangeDay={next ? () => go(next) : undefined}
          />
        </div>
      )}
      <main className={styles.wrap}>
        <aside>
          <section className={styles.info}>
            <img src={room} alt="" />
            <div>
              <h2>Boardroom A</h2>
              <small>
                <Clock3 />
                {range(workingDay)}
              </small>
            </div>
          </section>
          <section className={styles.calendar}>{picker}</section>
          {events && <Summary events={events} />}
        </aside>
        <article>
          <div className={`${styles.datebar} row`}>
            <Popover.Root open={calendar} onOpenChange={setCalendar}>
              <Popover.Trigger ref={dateButton} className={styles.date}>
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
            <div className={styles.controls}>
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
              className={styles.skeleton}
              aria-label="Loading schedule"
            />
          )}
          {query.isError && (
            <section role="alert" className={styles.message}>
              {events ? "Schedule may be outdated. " : ""}
              {query.error.message}
              <button onClick={() => query.refetch()}>Retry</button>
            </section>
          )}
          {events && !query.isError && !proposedBooking && (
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
                `No opening in the next ${searchDays} days.`
              )}
            </section>
          )}
          {events && (
            <Timeline
              key={timelineReset}
              day={day}
              now={now}
              events={events}
              autoScroll={!demo && autoScroll}
              unavailable={query.isError}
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
          fallbackFocus={dateButton}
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
