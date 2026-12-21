import { request } from "./request";
import { bookingSchema, type Draft } from "../domain/booking";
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
