import { http, delay, HttpResponse } from "msw";
import {
  dateSchema,
  dayOf,
  draftSchema,
  validate,
  status,
} from "../bookings/domain/booking";
import type { ErrorCode } from "../shared/api/request";
import { read, write, storageKey } from "./storage";

const fail = (
  status: number,
  code: ErrorCode,
  message: string,
  fields?: Record<string, string>,
) => HttpResponse.json({ code, message, fields }, { status });
export function handlers(
  mode = new URLSearchParams(location.search).get("demo"),
  clock = () => new Date(),
  latency = 280,
) {
  const base = location.origin + import.meta.env.BASE_URL + "api/";
  function once(name: string) {
    if (mode !== name) return false;
    mode = null;
    return true;
  }
  async function handle({ request }: { request: Request }) {
    await delay(mode === "slow" ? 2200 : latency);
    const url = new URL(request.url);
    try {
      const payload =
        request.method === "PATCH" || request.method === "POST"
          ? await request.json().catch(() => null)
          : null;
      const now = clock();
      if (url.pathname.endsWith("/demo/reset")) {
        localStorage.removeItem(storageKey);
        read(dayOf(now));
        return new HttpResponse(null, { status: 204 });
      }
      const list = read(dayOf(now));
      if (request.method === "GET") {
        if (once("load-error"))
          return fail(500, "INTERNAL_ERROR", "Unable to load schedule.");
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
      const create = request.method === "POST";
      const current = create
        ? undefined
        : list.find((b) => b.id === url.pathname.split("/").pop());
      if (!create && !current)
        return fail(404, "BOOKING_NOT_FOUND", "This booking no longer exists.");
      if (current && status(current, now) !== "Upcoming")
        return fail(
          409,
          "BOOKING_STARTED",
          "This meeting has already started.",
        );
      const others = list.filter((b) => b !== current);
      if (request.method === "DELETE") {
        if (once("save-error"))
          return fail(500, "INTERNAL_ERROR", "Could not delete. Please retry.");
        write(others);
        return new HttpResponse(null, { status: 204 });
      }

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
      const issue = validate(b, others, now);
      if (issue?.field === "conflict")
        return fail(409, "BOOKING_CONFLICT", issue.message);
      if (issue)
        return fail(400, "VALIDATION_ERROR", issue.message, {
          [issue.field]: issue.message,
        });
      if (once("save-error"))
        return fail(500, "INTERNAL_ERROR", "Could not save. Please retry.");
      if (create && once("conflict")) {
        write([...list, { ...b, title: "Team meeting" }]);
        return fail(
          409,
          "BOOKING_CONFLICT",
          "This time was just booked. Choose another interval.",
        );
      }
      write([...others, b]);
      return HttpResponse.json(b, { status: create ? 201 : 200 });
    } catch {
      return fail(
        500,
        "INTERNAL_ERROR",
        "Cannot access local bookings. Check browser storage.",
      );
    }
  }
  const path = base + "bookings";
  return [
    http.get(path, handle),
    http.post(path, handle),
    http.patch(path + "/:id", handle),
    http.delete(path + "/:id", handle),
    http.post(base + "demo/reset", handle),
  ];
}
