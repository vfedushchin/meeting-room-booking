export type ErrorCode =
  | "VALIDATION_ERROR"
  | "BOOKING_CONFLICT"
  | "BOOKING_STARTED"
  | "BOOKING_NOT_FOUND"
  | "INTERNAL_ERROR"
  | "NETWORK_ERROR";
export class ApiError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}
export async function request(
  path: string,
  method = "GET",
  data?: unknown,
): Promise<unknown> {
  const response = await fetch(
    new URL(import.meta.env.BASE_URL + "api/" + path, location.origin),
    {
      method,
      headers: data ? { "Content-Type": "application/json" } : {},
      body: JSON.stringify(data),
    },
  ).catch(() => {
    throw new ApiError(
      "NETWORK_ERROR",
      "Connection failed. Check your network and retry.",
    );
  });
  if (response.status === 204) return;
  const body = await response.json().catch(() => {
    throw new ApiError("INTERNAL_ERROR", "Unexpected response. Please retry.");
  });
  if (!response.ok) throw new ApiError(body.code, body.message, body.fields);
  return body;
}
