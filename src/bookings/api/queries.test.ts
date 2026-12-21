import { QueryClient } from "@tanstack/react-query";
import { it, expect } from "vitest";
import { schedule, applyConfirmedChange } from "./queries";
it("reconciles confirmed moves and deletes in day and range caches without touching other data", async () => {
  const client = new QueryClient();
  const original = {
    id: "one",
    date: "2026-12-21",
    start: "10:00",
    end: "10:45",
  };
  const moved = { ...original, date: "2026-12-22" };
  const later = { ...moved, id: "two", start: "15:00", end: "16:00" };
  const source = schedule(original.date).queryKey;
  const target = schedule(moved.date).queryKey;
  const range = schedule(original.date, moved.date).queryKey;
  client.setQueryData(source, [original]);
  client.setQueryData(target, [later]);
  client.setQueryData(range, [original, later]);
  client.setQueryData(["unrelated"], true);
  await applyConfirmedChange(client, original, moved);
  expect(client.getQueryData(source)).toEqual([]);
  expect(client.getQueryData(target)).toEqual([moved, later]);
  expect(client.getQueryData(range)).toEqual([moved, later]);
  await applyConfirmedChange(client, moved, null);
  expect(client.getQueryData(target)).toEqual([later]);
  expect(client.getQueryData(range)).toEqual([later]);
  expect(client.getQueryState(["unrelated"])?.isInvalidated).toBe(false);
});
