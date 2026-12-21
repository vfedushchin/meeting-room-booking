import { setupServer } from "msw/node";
import { beforeAll, afterAll, expect, it } from "vitest";
import { handlers } from "./handlers";
import { save, remove, reset } from "../bookings/api/bookings";
import { request } from "../bookings/api/request";
const server = setupServer(
  ...handlers({
    mode: "conflict",
    clock: () => new Date(2026, 11, 21, 10, 20),
    latency: 0,
  }),
);
beforeAll(() => server.listen());
afterAll(() => server.close());
it("refreshes a conflict, persists changes and resets only demo data", async () => {
  const draft = { date: "2026-12-21", start: "15:00", end: "15:45" };
  const path = "bookings?date=" + draft.date;
  localStorage.setItem("other", "keep");
  const before = await request(path);
  await expect(save(draft)).rejects.toMatchObject({
    code: "BOOKING_CONFLICT",
    message: "Simulated booking conflict. Choose another interval.",
  });
  const refreshed = await request(path);
  expect(refreshed).toEqual(
    expect.arrayContaining([
      ...(before as object[]),
      expect.objectContaining({ ...draft, simulated: true }),
    ]),
  );
  expect(refreshed).toHaveLength(5);
  await expect(save(draft)).rejects.toMatchObject({ code: "BOOKING_CONFLICT" });
  const b = await save({ ...draft, start: "15:45", end: "16:15" });
  expect(await request(path)).not.toContainEqual(
    expect.objectContaining({ simulated: true }),
  );
  expect(await request(path)).toContainEqual(b);
  await expect(
    save({ ...draft, start: "14:30", end: "15:00" }, b.id),
  ).rejects.toMatchObject({
    code: "BOOKING_CONFLICT",
    message: "Another booking overlaps this time.",
  });
  expect(await request(path)).toContainEqual(b);
  await save({ ...draft, start: "17:00", end: "18:00" }, b.id);
  expect(await request(path)).toHaveLength(5);
  await remove(b.id);
  await expect(remove(b.id)).rejects.toMatchObject({
    code: "BOOKING_NOT_FOUND",
  });
  await reset();
  expect(await request(path)).toHaveLength(4);
  expect(localStorage.getItem("other")).toBe("keep");
});
it("rejects deletion after the meeting starts", async () => {
  const path = "bookings?date=2026-12-21";
  const list = (await request(path)) as { id: string; start: string }[];
  const past = list.find((b) => b.start === "09:30")!;
  await expect(remove(past.id)).rejects.toMatchObject({
    code: "BOOKING_STARTED",
  });
  expect(await request(path)).toContainEqual(past);
});
