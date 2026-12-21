import { onlineManager } from "@tanstack/react-query";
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
  if (!onlineManager.isOnline() || navigator.onLine === false) {
    throw new ApiError(
      "NETWORK_ERROR",
      "You are offline. Reconnect and try again.",
    );
  }
  const signal = AbortSignal.timeout(12000);
  try {
    const response = await fetch(
      new URL(import.meta.env.BASE_URL + "api/" + path, location.origin),
      {
        method,
        signal,
        headers: data ? { "Content-Type": "application/json" } : {},
        body: JSON.stringify(data),
      },
    );
    if (response.status === 204) return;
    const body = await response.json();
    if (!response.ok)
      throw new ApiError(
        body?.code ?? "INTERNAL_ERROR",
        body?.message ?? "Request failed. Please retry.",
        body?.fields,
      );
    return body;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (signal.aborted)
      throw new ApiError(
        "NETWORK_ERROR",
        "Request timed out. Check the schedule before retrying.",
      );
    if (error instanceof SyntaxError)
      throw new ApiError(
        "INTERNAL_ERROR",
        "Unexpected response. Please retry.",
      );
    throw new ApiError(
      "NETWORK_ERROR",
      "Connection failed. Check your network and retry.",
    );
  }
}
export function classifyError(error: Error | null) {
  const response = error instanceof ApiError ? error : undefined;
  const conflict = response?.code === "BOOKING_CONFLICT";
  const stale =
    response?.code === "BOOKING_STARTED" ||
    response?.code === "BOOKING_NOT_FOUND";
  return {
    conflict,
    stale,
    needsRefresh: conflict || stale,
    fields: response?.fields,
    message: error?.message,
  };
}
