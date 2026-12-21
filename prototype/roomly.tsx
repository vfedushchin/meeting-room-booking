// Throwaway UI study at /prototype/roomly?variant=A|B|C|D. Which path makes finding 45 minutes easiest?
import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { format, parseISO, addDays, isValid } from "date-fns";
import { DayPicker } from "react-day-picker";
import * as Dialog from "@radix-ui/react-dialog";
import { toast, Toaster } from "sonner";
import {
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Plus,
  ArrowLeft,
  ArrowRight,
  Users,
  Layers,
  PenTool,
  MessagesSquare,
  CalendarDays,
  X,
  Ellipsis,
  Trash2,
  ArrowUpRight,
  Check,
  Globe2,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "react-day-picker/style.css";
import room from "./room.svg";
import "./style.css";

const params = new URLSearchParams(location.search),
  demo = params.get("demo");
const today = format(new Date(), "yyyy-MM-dd"),
  shift = (day: string, n: number) =>
    format(addDays(parseISO(day), n), "yyyy-MM-dd");
const initial = params.get("date") || "";
const names = {
  A: "Schedule first",
  B: "Availability first",
  C: "Time first",
  D: "Quick schedule",
};
type Key = keyof typeof names;
const keys = Object.keys(names) as Key[];
type Span = { start: number; end: number };
type Booking = Span & { day: string; title: string; id: number };
const mins = (s: string) =>
  !s ? NaN : Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
const pad = (n: number) => String(n).padStart(2, "0");
const time = (n: number) =>
  Number.isFinite(n) ? pad(Math.floor(n / 60)) + ":" + pad(n % 60) : "";
const duration = (n: number) =>
  [n >= 60 ? Math.floor(n / 60) + "h" : "", n % 60 ? (n % 60) + " min" : ""]
    .filter(Boolean)
    .join(" ");
const range = (b: Span) => time(b.start) + " – " + time(b.end);
const lengthOf = (b: Span) => b.end - b.start;
function seed() {
  const list: Booking[] = [];
  function add(offset: number, start: number, end: number, title: string) {
    list.push({
      day: shift(today, offset),
      start,
      end,
      title,
      id: list.length + 1,
    });
  }
  add(0, 570, 600, "Daily standup");
  add(0, 660, 750, "Product planning");
  add(0, 840, 900, "Design review");
  add(0, 975, 1020, "1:1 meeting");
  add(-1, 600, 660, "Sprint review");
  add(1, 600, 690, "Team workshop");
  add(1, 780, 840, "Hiring sync");
  for (let i = 540; i < 1080; i += 90) add(3, i, i + 90, "Strategy workshop");
  return list;
}
function openings(list: Booking[], day: string, id = 0) {
  let cursor = day === today ? 620 : day < today ? 1080 : 540;
  const gaps: Span[] = [];
  for (const b of [
    ...list
      .filter((b) => b.day === day && b.id !== id)
      .sort((a, b) => a.start - b.start),
    { start: 1080, end: 1080 },
  ]) {
    if (b.start - cursor >= 30) gaps.push({ start: cursor, end: b.start });
    cursor = Math.max(cursor, b.end);
  }
  return gaps;
}
const suggestion = (b: Span) => ({ ...b, end: Math.min(b.start + 60, b.end) });
const fits = (g: Span, b: Span) => g.start <= b.start && g.end >= b.end;
function Switcher({ v, change }: { v: Key; change: (k: Key) => void }) {
  function cycle(d: number) {
    change(keys[(keys.indexOf(v) + d + keys.length) % keys.length]!);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target as HTMLElement).closest(
          "button,input,textarea,select,a,[contenteditable],[role=dialog],.rdp-root",
        )
      )
        return;
      if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        cycle(e.key === "ArrowLeft" ? -1 : 1);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  return (
    <nav>
      <button
        aria-label="Previous variant"
        onClick={(e) => {
          cycle(-1);
          if (e.detail) e.currentTarget.blur();
        }}
      >
        <ArrowLeft />
      </button>
      <strong aria-live="polite">
        <b>{v}</b>
        {names[v]}
      </strong>
      <button
        aria-label="Next variant"
        onClick={(e) => {
          cycle(1);
          if (e.detail) e.currentTarget.blur();
        }}
      >
        <ArrowRight />
      </button>
    </nav>
  );
}
function App() {
  const [v, variant] = useState<Key>(
    keys.find((k) => k === params.get("variant")) ?? "A",
  );
  const [day, date] = useState(
    /^\d{4}-\d\d-\d\d$/.test(initial) && isValid(parseISO(initial))
      ? initial
      : today,
  );
  const [list, set] = useState(seed),
    [selection, pick] = useState<Span>(),
    [draft, edit] = useState<Booking>(),
    [original, base] = useState<Booking>();
  const [overlay, show] = useState(""),
    [error, warn] = useState(""),
    [touched, touch] = useState(false),
    [busy, wait] = useState(false);
  const [failure, fail] = useState(demo === "load-error"),
    [loading, load] = useState(demo === "slow"),
    [scenario, simulate] = useState(demo);
  const [hover, point] = useState<number>();
  useEffect(() => {
    const t = setTimeout(() => load(false), 1500);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    params.set("variant", v);
    params.set("date", day);
    history.replaceState(null, "", "?" + params);
  }, [day, v]);
  const events = list.filter((b) => b.day === day),
    occupied = events.reduce((n, b) => n + lengthOf(b), 0),
    gaps = openings(list, day);
  const chosen = selection ?? (gaps[0] ? suggestion(gaps[0]) : undefined);
  const active = v === "C" || !!selection;
  const allowed =
    chosen &&
    gaps.some((g) => fits(g, chosen)) &&
    lengthOf(chosen) >= 30 &&
    lengthOf(chosen) <= 120;
  const next = Array.from({ length: 30 }, (_, i) =>
    shift(day < today ? shift(today, -1) : day, i + 1),
  ).find((d) => openings(list, d).length);
  const readonly =
    !!original?.id &&
    (original.day < today || (original.day === today && original.start <= 620));
  function go(d: string) {
    date(d);
    pick(undefined);
    show("");
    point(undefined);
    if (demo === "slow") {
      load(true);
      setTimeout(() => load(false), 1200);
    }
  }
  function open(b: Span) {
    if (!("id" in b)) pick(b);
    const item =
      "id" in b
        ? (b as Booking)
        : { start: b.start, end: b.end, day, title: "", id: 0 };
    edit(item);
    base(item);
    warn("");
    touch(false);
    show("form");
  }
  function close() {
    if (!busy)
      show(
        overlay === "form" && JSON.stringify(original) !== JSON.stringify(draft)
          ? "discard"
          : "",
      );
  }
  const free = draft ? openings(list, draft.day, draft.id) : [];
  const invalid = !draft
    ? ""
    : !draft.day || !time(draft.start) || !time(draft.end)
      ? "Enter a date and both times."
      : draft.start < 540 || draft.end > 1080
        ? "Choose a time between 09:00 and 18:00."
        : lengthOf(draft) < 30 || lengthOf(draft) > 120
          ? "Choose 30 minutes to 2 hours."
          : draft.day < today || (draft.day === today && draft.start < 620)
            ? "Choose a future time."
            : !free.some((g) => fits(g, draft))
              ? "This time is unavailable. Try another opening."
              : "";
  function update(p: Partial<Booking>) {
    edit({ ...draft!, ...p });
    warn("");
  }
  function save() {
    if (!draft || busy || readonly) return;
    touch(true);
    if (invalid) return;
    wait(true);
    setTimeout(
      () => {
        wait(false);
        simulate(null);
        if (scenario === "save-error") {
          warn("Could not save. Please try again.");
          return;
        }
        if (
          scenario === "conflict" &&
          (!draft.id ||
            original!.day !== draft.day ||
            original!.end <= draft.start ||
            original!.start >= draft.end)
        ) {
          const competitor = { ...draft, id: Date.now(), title: "Team sync" };
          set([...list, competitor]);
          warn(
            "Someone else just booked this time. Your details are saved here.",
          );
          return;
        }
        set([
          ...list.filter((b) => b.id !== draft.id),
          { ...draft, id: draft.id || Date.now(), title: draft.title.trim() },
        ]);
        go(draft.day);
        toast.success(draft.id ? "Booking updated" : "Booking created");
      },
      scenario === "slow" ? 1500 : 300,
    );
  }
  const calendar = (
    <DayPicker
      key={day}
      mode="single"
      required
      weekStartsOn={1}
      selected={parseISO(day)}
      defaultMonth={parseISO(day)}
      onSelect={(d) => go(format(d, "yyyy-MM-dd"))}
      showOutsideDays
    />
  );
  const info = (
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
  );
  const stats = (
    <section className="stats">
      <h3>Day overview</h3>
      <div className="meter">
        <div style={{ width: occupied / 5.4 + "%" }} />
      </div>
      {["Meetings", "Booked", "Free"].map((s, i) => (
        <div className="row" key={s}>
          <small>{s}</small>
          <strong>
            {
              [
                events.length,
                duration(occupied) || "0 min",
                duration(540 - occupied) || "0 min",
              ][i]
            }
          </strong>
        </div>
      ))}
    </section>
  );
  const cta = (
    <button
      className="primary create"
      disabled={!gaps.length || loading || failure}
      onClick={() => open(allowed ? chosen! : suggestion(gaps[0]!))}
    >
      <Plus />
      {v === "D" && selection && allowed
        ? "Book " + range(selection)
        : "New booking"}
    </button>
  );
  const picker = chosen && (
    <section className="picker">
      <h3>Choose a time</h3>
      <div className="row">
        <input
          aria-label="Start time"
          type="time"
          value={time(chosen.start)}
          onChange={(e) => {
            const start = mins(e.target.value);
            if (e.target.value) pick({ start, end: start + lengthOf(chosen) });
          }}
        />
        <select
          aria-label="Duration"
          value={lengthOf(chosen)}
          onChange={(e) =>
            pick({ ...chosen, end: chosen.start + Number(e.target.value) })
          }
        >
          {Array.from(new Set([lengthOf(chosen), 30, 45, 60, 75, 90, 105, 120]))
            .sort((a, b) => a - b)
            .map((n) => (
              <option key={n} value={n}>
                {duration(n)}
              </option>
            ))}
        </select>
      </div>
      {!allowed && <p role="alert">Choose a free interval.</p>}
      <button
        className="primary"
        disabled={!allowed}
        onClick={() => open(chosen)}
      >
        Review booking <ArrowUpRight />
      </button>
    </section>
  );
  const available = (
    <div className="offers">
      {gaps.map((g) => {
        const selected =
          v === "D" && !!selection && allowed && fits(g, selection);
        return (
          <button
            key={g.start}
            aria-pressed={v === "D" ? !!selected : undefined}
            onClick={() => {
              if (v !== "D") return open(suggestion(g));
              if (selected) return open(selection!);
              pick(suggestion(g));
              requestAnimationFrame(() => {
                const preview = document.querySelector(".D .proposal");
                if (!preview) return;
                const rect = preview.getBoundingClientRect();
                if (
                  rect.bottom > innerHeight - (innerWidth < 768 ? 140 : 85) ||
                  rect.top < 0
                )
                  preview.scrollIntoView({
                    block: "center",
                    behavior: matchMedia("(prefers-reduced-motion: reduce)")
                      .matches
                      ? "instant"
                      : "smooth",
                  });
              });
            }}
          >
            <strong>{range(g)}</strong>
            <small>{duration(lengthOf(g))} free</small>
            {selected ? <Check /> : <ArrowUpRight />}
          </button>
        );
      })}
    </div>
  );
  const dateBar = (
    <div className="datebar row">
      <button className="date" onClick={() => show("calendar")}>
        <CalendarDays />
        {format(parseISO(day), "EEEE, MMMM d")}
      </button>
      <div className="controls">
        <button onClick={() => go(today)}>Today</button>
        <button aria-label="Previous day" onClick={() => go(shift(day, -1))}>
          <ChevronLeft />
        </button>
        <button aria-label="Next day" onClick={() => go(shift(day, 1))}>
          <ChevronRight />
        </button>
      </div>
    </div>
  );
  const Preview = v === "D" ? "button" : "div";
  const timeline = (
    <section className="timeline">
      <div className="grid">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="hour" style={{ top: i * 96 }}>
            <span>{time(540 + i * 60)}</span>
          </div>
        ))}
        {gaps.map((g) => {
          function at(e: React.MouseEvent) {
            if ((e.target as Element).closest("span")) return g.start;
            return Math.max(
              g.start,
              Math.min(
                g.end - 30,
                Math.round(
                  (g.start +
                    (e.clientY - e.currentTarget.getBoundingClientRect().top) /
                      1.6) /
                    15,
                ) * 15,
              ),
            );
          }
          return (
            <button
              className={
                v === "D" && selection && allowed && fits(g, selection)
                  ? "gap selected"
                  : "gap"
              }
              key={g.start}
              style={{ top: (g.start - 540) * 1.6, height: lengthOf(g) * 1.6 }}
              onMouseMove={(e) => point(at(e))}
              onMouseLeave={() => point(undefined)}
              onClick={(e) => {
                const start = e.detail ? at(e) : g.start;
                if (v === "C") pick({ start, end: start + lengthOf(chosen!) });
                else if (v === "D") pick(suggestion({ ...g, start }));
                else open(suggestion({ ...g, start }));
              }}
            >
              <span>
                <Plus />
                {hover !== undefined && hover >= g.start && hover < g.end
                  ? "Book at " + time(hover)
                  : range(g) + " · " + duration(lengthOf(g)) + " free"}
              </span>
            </button>
          );
        })}
        {events.map((b) => {
          const Icon =
            [Users, Layers, PenTool, MessagesSquare][b.id - 1] || CalendarDays;
          const past = day < today || (day === today && b.end <= 620);
          return (
            <button
              key={b.id}
              className={"meeting color" + b.id + (past ? " past" : "")}
              style={{
                top: (b.start - 540) * 1.6 + 2,
                height: lengthOf(b) * 1.6 - 4,
              }}
              onClick={() => open(b)}
            >
              <i>
                <Icon />
              </i>
              <div>
                <strong>{b.title || "Untitled meeting"}</strong>
                <small>{range(b)}</small>
              </div>
              <span>{past ? "Ended" : duration(lengthOf(b))}</span>
            </button>
          );
        })}
        {active && chosen && allowed && (
          <Preview
            onClick={v === "D" ? () => open(chosen) : undefined}
            className="proposal"
            style={{
              top: (chosen.start - 540) * 1.6 + 2,
              height: lengthOf(chosen) * 1.6 - 4,
            }}
          >
            <Check />
            {range(chosen)} · {v === "D" ? "Book room" : "Selected"}
          </Preview>
        )}
        {day === today && (
          <div className="now">
            <span>10:20</span>
          </div>
        )}
      </div>
    </section>
  );
  const empty = !gaps.length && (
    <section className="row notice">
      {day < today ? "Past date" : "No availability left"}
      {next && (
        <button onClick={() => go(next)}>
          Next opening · {format(parseISO(next), "MMM d")} <ChevronRight />
        </button>
      )}
    </section>
  );
  const cal = <section className="calendar">{calendar}</section>;
  const body = loading ? (
    <section className="skeleton" aria-label="Loading schedule" />
  ) : failure ? (
    <section className="notice">
      Could not load schedule.{" "}
      <button onClick={() => fail(false)}>Retry</button>
    </section>
  ) : (
    <>
      {empty}
      {timeline}
    </>
  );
  function VariantA(quick = false) {
    return (
      <>
        <aside>
          {info}
          {cal}
          {stats}
        </aside>
        <article>
          {dateBar}
          {quick && !loading && !failure && !!gaps.length && available}
          {body}
        </article>
      </>
    );
  }
  function VariantB() {
    return (
      <>
        <article>
          {dateBar}
          {!loading && !failure && !!gaps.length && (
            <>
              <h2>Available times</h2>
              {available}
            </>
          )}
          <h3>Day schedule</h3>
          {body}
        </article>
        <aside>
          {info}
          {stats}
          {cal}
        </aside>
      </>
    );
  }
  function VariantC() {
    return (
      <>
        <aside>
          {cal}
          {!loading && !failure && picker}
          {stats}
        </aside>
        <article>
          {dateBar}
          {body}
        </article>
      </>
    );
  }
  const titles: Record<string, string> = {
    form: readonly
      ? "Booking details"
      : draft?.id
        ? "Edit booking"
        : "New booking",
    calendar: "Select date",
    discard: "Discard changes?",
    delete: "Delete booking?",
    reset: "Reset demo data?",
    options: "Demo options",
  };
  const choices = draft
    ? free
        .filter((g) => lengthOf(g) >= lengthOf(draft))
        .map((g) =>
          Math.max(g.start, Math.min(draft.start, g.end - lengthOf(draft))),
        )
        .filter((n) => n !== draft.start)
        .sort((a, b) => Math.abs(a - draft.start) - Math.abs(b - draft.start))
        .slice(0, 3)
    : [];
  const starts = free.flatMap((g) =>
    Array.from(
      new Set([
        g.start,
        ...Array.from({ length: 36 }, (_, i) => 540 + i * 15).filter(
          (n) => n > g.start && n <= g.end - 30,
        ),
        g.end - 30,
      ]),
    ),
  );
  return (
    <div className={v}>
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
            {v !== "C" && cta}
            <button aria-label="Demo options" onClick={() => show("options")}>
              <Ellipsis />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {v === "A"
          ? VariantA()
          : v === "B"
            ? VariantB()
            : v === "C"
              ? VariantC()
              : VariantA(true)}
      </main>
      {import.meta.env.DEV && (
        <Switcher
          v={v}
          change={(k) => {
            variant(k);
            point(undefined);
          }}
        />
      )}
      <Dialog.Root
        open={!!overlay}
        onOpenChange={(o) => {
          if (!o) close();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="shade" />
          <Dialog.Content
            aria-describedby={undefined}
            className={"dialog " + overlay}
          >
            <div className="row">
              <Dialog.Title>{titles[overlay]}</Dialog.Title>
              <button disabled={busy} aria-label="Close" onClick={close}>
                <X />
              </button>
            </div>
            {overlay === "calendar" && calendar}
            {overlay === "options" && (
              <div className="options">
                {["conflict", "save-error", "slow", "load-error"].map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      simulate(s);
                      if (s === "load-error") fail(true);
                      show("");
                      toast("Demo · " + s);
                    }}
                  >
                    {s}
                  </button>
                ))}
                <button onClick={() => go(shift(today, 3))}>
                  Fully booked day
                </button>
                <button onClick={() => show("reset")}>Reset demo data</button>
              </div>
            )}
            {["reset", "delete", "discard"].includes(overlay) && (
              <>
                <p>
                  {overlay === "reset"
                    ? "Restore the original schedule?"
                    : overlay === "delete"
                      ? "Remove this meeting from Boardroom A?"
                      : "Your changes will be lost."}
                </p>
                <div className="tools">
                  <button
                    onClick={() => show(overlay === "reset" ? "" : "form")}
                  >
                    Cancel
                  </button>
                  <button
                    className="danger"
                    onClick={() => {
                      if (overlay === "delete") {
                        set(list.filter((b) => b.id !== draft!.id));
                        pick(undefined);
                        toast.success("Booking deleted");
                      }
                      if (overlay === "reset") {
                        set(seed());
                        simulate(null);
                        fail(false);
                        go(today);
                      }
                      show("");
                    }}
                  >
                    Confirm
                  </button>
                </div>
              </>
            )}
            {overlay === "form" && draft && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  save();
                }}
              >
                <small>Boardroom A · Local time</small>
                <fieldset
                  disabled={busy || readonly}
                  onBlur={() => touch(true)}
                >
                  <label>
                    Meeting title
                    <input
                      placeholder="Untitled meeting"
                      maxLength={100}
                      value={draft.title}
                      onChange={(e) => update({ title: e.target.value })}
                    />
                  </label>
                  <label>
                    Date
                    <input
                      type="date"
                      value={draft.day}
                      onChange={(e) => update({ day: e.target.value })}
                    />
                  </label>
                  <div className="row">
                    {(["start", "end"] as const).map((k) => (
                      <label key={k}>
                        {k === "start" ? "Start" : "End"}
                        <input
                          type="time"
                          aria-describedby="validation"
                          value={time(draft[k])}
                          onChange={(e) => {
                            const n = mins(e.target.value);
                            update(
                              k === "start"
                                ? { start: n, end: n + (lengthOf(draft) || 60) }
                                : { end: n },
                            );
                          }}
                        />
                      </label>
                    ))}
                  </div>
                  {!readonly && (
                    <div className="quick">
                      {[30, 45, 60, 90, 120].map((n) => (
                        <button
                          type="button"
                          key={n}
                          aria-pressed={lengthOf(draft) === n}
                          onClick={() => update({ end: draft.start + n })}
                        >
                          {duration(n)}
                        </button>
                      ))}
                    </div>
                  )}
                  <small>
                    <Clock3 />
                    {duration(lengthOf(draft)) || "—"}
                  </small>
                  {!readonly && (
                    <select
                      aria-label="Available starts"
                      value=""
                      onChange={(e) => {
                        const start = Number(e.target.value);
                        update({ start, end: start + (lengthOf(draft) || 60) });
                      }}
                    >
                      <option value="" disabled>
                        Available start times
                      </option>
                      {starts.map((n) => (
                        <option value={n} key={n}>
                          {time(n)}
                        </option>
                      ))}
                    </select>
                  )}
                </fieldset>
                <div id="validation" role="alert">
                  {readonly
                    ? "Only upcoming bookings can be changed."
                    : error || (touched && invalid)}
                </div>
                {!readonly &&
                  touched &&
                  invalid &&
                  lengthOf(draft) >= 30 &&
                  lengthOf(draft) <= 120 && (
                    <div className="quick">
                      {choices.map((n) => (
                        <button
                          type="button"
                          key={n}
                          onClick={() =>
                            update({ start: n, end: n + lengthOf(draft) })
                          }
                        >
                          {time(n)}
                        </button>
                      ))}
                    </div>
                  )}
                {!readonly && (
                  <footer>
                    {!!draft.id && (
                      <button
                        type="button"
                        disabled={busy}
                        aria-label="Delete booking"
                        onClick={() => show("delete")}
                      >
                        <Trash2 />
                      </button>
                    )}
                    <button type="button" disabled={busy} onClick={close}>
                      Cancel
                    </button>
                    <button disabled={busy} className="primary">
                      {busy
                        ? "Saving…"
                        : draft.id
                          ? "Save changes"
                          : "Book room"}
                    </button>
                  </footer>
                )}
              </form>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <Toaster position="top-center" />
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
