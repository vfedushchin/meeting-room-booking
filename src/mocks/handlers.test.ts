import { setupServer } from "msw/node";
import { beforeAll, afterAll, expect, it } from "vitest";
import { handlers } from "./handlers";
import { save, remove, reset } from "../bookings/api/bookings";
import { request } from "../shared/api/request";
const server = setupServer(
  ...handlers("conflict", () => new Date(2026, 11, 21, 10, 20), 0),
);
beforeAll(() => server.listen());
afterAll(() => server.close());
it("refreshes a conflict, persists changes and resets only demo data", async () => {
  const draft = { date: "2026-12-21", start: "15:00", end: "15:45" };
  const path = "bookings?date=" + draft.date;
  localStorage.setItem("other", "keep");
  await expect(save(draft)).rejects.toMatchObject({ code: "BOOKING_CONFLICT" });
  expect(await request(path)).toHaveLength(5);
  const b = await save({ ...draft, date: "2026-12-23" });
  await save({ ...draft, start: "17:00", end: "18:00" }, b.id);
  expect(await request(path)).toHaveLength(6);
  await remove(b.id);
  await expect(remove(b.id)).rejects.toMatchObject({
    code: "BOOKING_NOT_FOUND",
  });
  await reset();
  expect(await request(path)).toHaveLength(4);
  expect(localStorage.getItem("other")).toBe("keep");
});
