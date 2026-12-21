import { queryOptions } from "@tanstack/react-query";
import { request } from "../../shared/api/request";
import { bookingSchema, type Draft } from "../domain/booking";
export const schedule = (date: string, to?: string) =>
  queryOptions({
    queryKey: ["bookings", date, to],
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
export async function save(draft: Draft, id?: string) {
  return bookingSchema.parse(
    await request(
      id ? "bookings/" + id : "bookings",
      id ? "PATCH" : "POST",
      draft,
    ),
  );
}
export const remove = (id: string) => request("bookings/" + id, "DELETE");
export const reset = () => request("demo/reset", "POST");
