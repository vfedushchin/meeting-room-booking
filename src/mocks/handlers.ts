import {
  demoEndsAfter,
  getDemoMode,
  slowDelayMs,
  type DemoMode,
} from "../shared/lib/demo";
import { http, delay, HttpResponse } from "msw";
import {
  type Booking,
  dateSchema,
  dayOf,
  draftSchema,
  validate,
  status,
} from "../bookings/domain/booking";
import type { ErrorCode } from "../bookings/api/request";
import { read, write, storageKey } from "./storage";

const fail = (
  status: number,
  code: ErrorCode,
  message: string,
  fields?: Record<string, string>,
) => HttpResponse.json({ code, message, fields }, { status });
type HandlerOptions = {
  mode?: DemoMode | null;
  clock?: () => Date;
  latency?: number;
  onDemoFinished?: (mode: DemoMode) => void;
};
export function handlers({
  mode = getDemoMode(),
  clock = () => new Date(),
  latency = 280,
  onDemoFinished,
}: HandlerOptions = {}) {
  let competingBooking: Booking | undefined;
  function finishAfter(name: DemoMode, milestone: "failure" | "recovery") {
    if (demoEndsAfter[name] === milestone) onDemoFinished?.(name);
  }
  const base = location.origin + import.meta.env.BASE_URL + "api/";
  function demoFailure(name: DemoMode, response: () => Response) {
    if (mode !== name) return;
    const result = response();
    mode = null;
    finishAfter(name, "failure");
    return result;
  }

  async function respond(action: (now: Date) => Response) {
    await delay(mode === "slow" ? slowDelayMs : latency);
    try {
      return action(clock());
    } catch {
      return fail(
        500,
        "INTERNAL_ERROR",
        "Cannot access local bookings. Check browser storage.",
      );
    }
  }
  function reset(now: Date) {
    localStorage.removeItem(storageKey);
    read(dayOf(now));
    clearCompetingBooking();
    return new HttpResponse(null, { status: 204 });
  }
  function withSimulation(bookings: Booking[]) {
    return competingBooking ? [...bookings, competingBooking] : bookings;
  }
  function clearCompetingBooking() {
    if (!competingBooking) return;
    competingBooking = undefined;
    finishAfter("conflict", "recovery");
  }
  function listBookings(request: Request, now: Date) {
    const list = withSimulation(read(dayOf(now)));
    const url = new URL(request.url);
    const failure = demoFailure("load-error", () =>
      fail(500, "INTERNAL_ERROR", "Unable to load schedule."),
    );
    if (failure) return failure;
    const q = url.searchParams;
    const from = q.get("date") ?? q.get("from"),
      to = q.get("date") ?? q.get("to");
    if (
      !from ||
      !to ||
      !dateSchema.safeParse(from).success ||
      !dateSchema.safeParse(to).success ||
      to < from
    )
      return fail(400, "VALIDATION_ERROR", "Invalid date range.");
    return HttpResponse.json(
      list
        .filter((b) => b.date >= from && b.date <= to)
        .sort((a, b) => a.start.localeCompare(b.start)),
    );
  }
  function withUpcoming(
    id: string,
    now: Date,
    apply: (current: Booking, others: Booking[]) => Response,
  ) {
    const list = read(dayOf(now));
    const current = list.find((b) => b.id === id);
    if (!current)
      return fail(404, "BOOKING_NOT_FOUND", "This booking no longer exists.");
    if (status(current, now) !== "Upcoming")
      return fail(409, "BOOKING_STARTED", "This meeting has already started.");
    const others = list.filter((b) => b !== current);

    return apply(current, others);
  }
  function deleteBooking(_current: Booking, others: Booking[]) {
    const failure = demoFailure("save-error", () =>
      fail(500, "INTERNAL_ERROR", "Could not delete. Please retry."),
    );
    if (failure) return failure;
    write(others);
    return new HttpResponse(null, { status: 204 });
  }

  function save(
    payload: unknown,
    now: Date,
    others: Booking[],
    current?: Booking,
  ) {
    const parsed = draftSchema.safeParse(
      current && payload && typeof payload === "object"
        ? { ...current, ...payload }
        : payload,
    );
    if (!parsed.success)
      return fail(
        400,
        "VALIDATION_ERROR",
        "Check your booking details.",
        Object.fromEntries(
          parsed.error.issues.map((i) => [i.path[0], i.message]),
        ),
      );
    const b = { ...parsed.data, id: current?.id ?? crypto.randomUUID() };
    const issue = validate(b, { bookings: withSimulation(others), now });
    if (issue?.field === "conflict")
      return fail(409, "BOOKING_CONFLICT", issue.message);
    if (issue)
      return fail(400, "VALIDATION_ERROR", issue.message, {
        [issue.field]: issue.message,
      });
    const failure =
      demoFailure("save-error", () =>
        fail(500, "INTERNAL_ERROR", "Could not save. Please retry."),
      ) ??
      (!current
        ? demoFailure("conflict", () => {
            competingBooking = {
              ...b,
              title: "Simulated competing booking",
              simulated: true,
            };
            return fail(
              409,
              "BOOKING_CONFLICT",
              "Simulated booking conflict. Choose another interval.",
            );
          })
        : undefined);
    if (failure) return failure;
    write([...others, b]);
    if (!current) clearCompetingBooking();
    return HttpResponse.json(b, { status: current ? 200 : 201 });
  }
  const path = base + "bookings";
  return [
    http.get(path, ({ request }) =>
      respond((now) => listBookings(request, now)),
    ),
    http.post(path, async ({ request }) => {
      const body = await request.json().catch(() => null);
      return respond((now) => save(body, now, read(dayOf(now))));
    }),
    http.patch(path + "/:id", async ({ request, params }) => {
      const body = await request.json().catch(() => null);
      return respond((now) =>
        withUpcoming(String(params.id), now, (current, others) =>
          save(body, now, others, current),
        ),
      );
    }),
    http.delete(path + "/:id", ({ params }) =>
      respond((now) => withUpcoming(String(params.id), now, deleteBooking)),
    ),
    http.post(base + "demo/reset", () => respond(reset)),
  ];
}
