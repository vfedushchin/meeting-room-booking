import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { bookingSchema, type Booking } from "../domain/booking";
import { request } from "./request";

const schedules = ["bookings"] as const;
export const schedule = (date: string, to?: string) =>
  queryOptions({
    queryKey: [...schedules, date, to] as const,
    networkMode: "always",
    refetchOnReconnect: true,
    retry: false,
    staleTime: 15000,
    queryFn: async () =>
      bookingSchema
        .array()
        .parse(
          await request(
            "bookings?" +
              new URLSearchParams(to ? { from: date, to } : { date }),
          ),
        ),
  });

export function refreshSchedules(client: QueryClient) {
  return client.invalidateQueries({ queryKey: schedules });
}

export function clearSimulatedBookings(client: QueryClient) {
  client.setQueriesData<Booking[]>({ queryKey: schedules }, (bookings) =>
    bookings?.some((booking) => booking.simulated)
      ? bookings.filter((booking) => !booking.simulated)
      : bookings,
  );
}

export async function reloadSchedulesAfterDemo(
  client: QueryClient,
  day: string,
) {
  await client.cancelQueries({ queryKey: schedules });
  clearSimulatedBookings(client);
  await Promise.all([
    client.invalidateQueries({ queryKey: schedules }),
    client.prefetchQuery({ ...schedule(day), staleTime: 0 }),
  ]);
}

// Patch only existing snapshots. One response cannot describe an unseen day.
export async function applyConfirmedChange(
  client: QueryClient,
  original: Booking | undefined,
  saved: Booking | null,
) {
  await client.cancelQueries({ queryKey: schedules });
  for (const [key, bookings] of client.getQueriesData<Booking[]>({
    queryKey: schedules,
  })) {
    const [, from, to = from] = key;
    if (!bookings || typeof from !== "string" || typeof to !== "string")
      continue;
    const covers = (date: string) => date >= from && date <= to;
    if (!(original && covers(original.date)) && !(saved && covers(saved.date)))
      continue;
    const updated = bookings.filter(
      (item) => item.id !== original?.id && item.id !== saved?.id,
    );
    if (saved && covers(saved.date)) updated.push(saved);
    client.setQueryData(
      key,
      updated.sort((a, b) => a.start.localeCompare(b.start)),
    );
  }
  await refreshSchedules(client);
}
