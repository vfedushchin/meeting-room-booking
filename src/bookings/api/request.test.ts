import { it, expect, vi } from "vitest";
import { request } from "./request";
it("aborts a stalled request and reports a timeout instead of staying pending", async () => {
  const controller = new AbortController();
  const timeout = vi
    .spyOn(AbortSignal, "timeout")
    .mockReturnValue(controller.signal);
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(init.signal?.reason),
        );
      }),
  );
  try {
    const pending = request("bookings", "POST", {});
    controller.abort();
    await expect(pending).rejects.toMatchObject({
      code: "NETWORK_ERROR",
      message: expect.stringMatching(/timed out/),
    });
    expect(timeout).toHaveBeenCalledWith(12000);
  } finally {
    fetch.mockRestore();
    timeout.mockRestore();
  }
});
