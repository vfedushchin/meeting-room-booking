import { http, delay, HttpResponse } from "msw";
import { waitFor } from "@testing-library/react";
import { afterEach } from "vitest";
import { shift } from "../bookings/domain/booking";
import { fullDay } from "../test/fullDay";
import { render, screen, fireEvent } from "@testing-library/react";
import { it, expect, beforeAll, afterAll, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { setupServer } from "msw/node";
import { handlers } from "../mocks/handlers";
import { App } from "./App";
const server = setupServer(...handlers({ mode: null, latency: 0 }));
afterEach(() => server.resetHandlers());
beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 21, 10, 20));
  server.listen();
});
afterAll(() => {
  server.close();
  vi.useRealTimers();
});
function mount() {
  localStorage.clear();
  history.replaceState(null, "", "/");
  render(
    <QueryClientProvider client={new QueryClient()}>
      <App />
    </QueryClientProvider>,
  );
}
it("follows the selected day through a full day to its next opening", async () => {
  mount();
  expect(screen.getByRole("heading", { name: "Boardroom A" })).toBeVisible();
  await screen.findByText("Daily standup");
  for (let i = 0; i < 3; i++)
    fireEvent.click(screen.getByLabelText("Next day"));
  fireEvent.click(await screen.findByText(/Next opening/));
  expect(location.search).toContain("2026-12-25");
  await screen.findByText(/No bookings yet/);
});
async function propose() {
  mount();
  fireEvent.click(await screen.findByText("15:00 – 16:15"));
  fireEvent.click(screen.getByText(/15:00 – 16:00 · Book room/));
  fireEvent.change(screen.getByPlaceholderText("Untitled meeting"), {
    target: { value: "After lunch" },
  });
  fireEvent.click(screen.getByRole("button", { name: "45 min" }));
  fireEvent.click(screen.getByText("Create booking"));
}
it("books 45 minutes from Quick schedule, leaves 30 and supports deletion", async () => {
  await propose();
  await screen.findByText("15:45 – 16:15");
  fireEvent.click(screen.getByText("After lunch"));
  fireEvent.click(screen.getByLabelText("Delete booking"));
  fireEvent.click(screen.getByText("Delete"));
  await screen.findByText("15:00 – 16:15");
  expect(screen.queryByText("After lunch")).toBeNull();
});
it("keeps a conflicting draft and retries with another 45-minute opening", async () => {
  server.use(...handlers({ mode: "conflict", latency: 0 }));
  await propose();
  await screen.findByText(/Simulated booking conflict/);
  expect(screen.getByPlaceholderText("Untitled meeting")).toHaveValue(
    "After lunch",
  );
  expect(screen.getByLabelText("End")).toHaveValue("15:45");
  fireEvent.click(screen.getByText("13:15 – 14:00"));
  fireEvent.click(screen.getByText("Create booking"));
  await screen.findByText("After lunch");
});
it("protects a draft, permits a self-edit and moves it to an empty date", async () => {
  mount();
  fireEvent.click(await screen.findByText("Design review"));
  fireEvent.change(screen.getByPlaceholderText("Untitled meeting"), {
    target: { value: "Moved review" },
  });
  fireEvent.click(screen.getByText("Cancel"));
  fireEvent.click(screen.getByText("Discard changes"));
  fireEvent.click(await screen.findByText("Design review"));
  expect(screen.getByPlaceholderText("Untitled meeting")).toHaveValue(
    "Design review",
  );
  fireEvent.click(screen.getByText("Save changes"));
  await screen.findByText("Booking updated");
  fireEvent.click(screen.getByText("Design review"));
  fireEvent.change(screen.getByLabelText("Date"), {
    target: { value: "2026-12-23" },
  });
  await screen.findByLabelText("Available starts");
  fireEvent.click(screen.getByText("Save changes"));
  await screen.findByText(/Wednesday, December 23$/);
  expect(location.search).toContain("2026-12-23");
});
it("shows ended meetings as read-only", async () => {
  mount();
  fireEvent.click(await screen.findByText("Daily standup"));
  expect(screen.getByLabelText("Start")).toBeDisabled();
  expect(screen.queryByLabelText("Delete booking")).toBeNull();
});
it("can carry a draft forward if the meeting starts during editing", async () => {
  mount();
  fireEvent.click(await screen.findByText("Product planning"));
  fireEvent.change(screen.getByLabelText("Meeting title"), {
    target: { value: "Later" },
  });
  vi.setSystemTime(new Date(2026, 11, 21, 11, 1));
  fireEvent.focus(window);
  fireEvent.click(await screen.findByText("Use as new booking"));
  expect(screen.getByLabelText("Meeting title")).toHaveValue("Later");
  expect(screen.getByText("Create booking")).toBeVisible();
  vi.setSystemTime(new Date(2026, 11, 21, 10, 20));
});
it("retries a failed initial load", async () => {
  server.use(...handlers({ mode: "load-error", latency: 0 }));
  mount();
  expect(screen.getByLabelText("Loading schedule")).toBeVisible();
  fireEvent.click(await screen.findByText("Retry"));
  await screen.findByText("Daily standup");
});
it("recovers a failed save without duplicating the booking", async () => {
  server.use(...handlers({ mode: "save-error", latency: 0 }));
  await propose();
  await screen.findByText(/Could not save/);
  fireEvent.click(screen.getByText("Create booking"));
  await screen.findByText("After lunch");
  expect(screen.getAllByText("After lunch")).toHaveLength(1);
});
it("retains duration through a cleared start and validates on blur", async () => {
  mount();
  fireEvent.click(await screen.findByText("1:1 meeting"));
  const start = screen.getByLabelText("Start");
  fireEvent.change(start, { target: { value: "" } });
  expect(start).not.toHaveAttribute("aria-invalid", "true");
  fireEvent.blur(start);
  await screen.findByText(/invalid time/i);
  expect(start).toHaveAccessibleDescription(/invalid time/i);
  expect(screen.getByLabelText("Meeting title")).not.toHaveAttribute(
    "aria-invalid",
    "true",
  );
  fireEvent.change(start, { target: { value: "15:00" } });
  expect(screen.getByLabelText("End")).toHaveValue("15:45");
  await waitFor(() => expect(screen.queryByText(/invalid time/i)).toBeNull());
});
it.each([
  ["Date", "2026-12-23"],
  ["End", "16:15"],
])("clears a submitted overlap after changing %s", async (field, value) => {
  mount();
  fireEvent.click(await screen.findByText("15:00 – 16:15"));
  fireEvent.click(screen.getByText(/15:00 – 16:00 · Book room/));
  fireEvent.change(screen.getByLabelText("End"), {
    target: { value: "16:30" },
  });
  fireEvent.click(screen.getByText("Create booking"));
  await screen.findByText(/Another booking overlaps/);
  fireEvent.change(screen.getByLabelText(field), { target: { value } });
  await screen.findByLabelText("Available starts");
  await waitFor(() =>
    expect(screen.queryByText(/Another booking overlaps/)).toBeNull(),
  );
});
it("keeps the selected day focused in the desktop calendar", async () => {
  mount();
  const day = await screen.findByRole("button", {
    name: /Tuesday, December 22nd/,
  });
  day.focus();
  fireEvent.click(day);
  await screen.findByText("Team sync");
  expect(day).toHaveFocus();
});
it("prevents a second submission while saving", async () => {
  let writes = 0;
  server.use(
    http.post("*/api/bookings", async () => {
      writes++;
      await delay(120);
      return HttpResponse.json(
        {
          id: "saved",
          date: "2026-12-21",
          start: "15:00",
          end: "15:45",
          title: "After lunch",
        },
        { status: 201 },
      );
    }),
  );
  await propose();
  const pending = await screen.findByText("Saving…");
  expect(pending).toBeDisabled();
  fireEvent.click(pending);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(writes).toBe(1);
});
it("reports when no opening exists within the search limit", async () => {
  mountWithFullSchedule();
  await screen.findByText(/No opening in the next 30 days/);
  expect(screen.getByText("New booking")).toBeDisabled();
});
function mountWithFullSchedule() {
  server.use(
    http.get("*/api/bookings", ({ request }) => {
      const params = new URL(request.url).searchParams;
      const date = params.get("date") ?? params.get("from")!;
      return HttpResponse.json(
        Array.from({ length: params.has("date") ? 1 : 30 }, (_, i) =>
          fullDay(shift(date, i)),
        ).flat(),
      );
    }),
  );
  mount();
}

it("rejects an offline write without queuing it or locking the dialog", async () => {
  mount();
  fireEvent.click(await screen.findByText("Design review"));
  fireEvent.change(screen.getByLabelText("Meeting title"), {
    target: { value: "Offline draft" },
  });
  const saves = vi.fn();
  server.use(
    http.patch("*/api/bookings/:id", () => {
      saves();
      return HttpResponse.error();
    }),
  );
  fireEvent(window, new Event("offline"));
  try {
    fireEvent.click(screen.getByText("Save changes"));
    await screen.findByText(/offline/i, { selector: "[role=alert]" });
    expect(screen.getByLabelText("Meeting title")).toHaveValue("Offline draft");
    expect(screen.getByText("Cancel")).toBeEnabled();
    fireEvent.click(screen.getByText("Cancel"));
    fireEvent.click(screen.getByText("Discard changes"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  } finally {
    fireEvent(window, new Event("online"));
  }
  expect(saves).not.toHaveBeenCalled();
});
async function draftBeforeRefreshFailure() {
  mount();
  fireEvent.click(await screen.findByText("15:00 – 16:15"));
  fireEvent.click(screen.getByText(/15:00 – 16:00 · Book room/));
  fireEvent.change(screen.getByLabelText("Meeting title"), {
    target: { value: "Review draft" },
  });
  server.use(
    http.get("*/api/bookings", () => HttpResponse.error(), { once: true }),
  );
  fireEvent.click(screen.getByText("Create booking"));
}
it("keeps confirmed writes visible when the follow-up GET fails", async () => {
  await draftBeforeRefreshFailure();
  await screen.findByText("Retry");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.getByText("Review draft")).toBeVisible();
  expect(screen.queryByText("15:00 – 16:15")).toBeNull();
  expect(screen.getByText("New booking")).toBeDisabled();
  fireEvent.click(screen.getByText("Retry"));
  await waitFor(() => expect(screen.getByText("New booking")).toBeEnabled());
});
it("withholds stale choices after a conflict until retry succeeds", async () => {
  server.use(...handlers({ mode: "conflict", latency: 0 }));
  await draftBeforeRefreshFailure();
  const retry = await screen.findByText(/Unable to load schedule. Retry/);
  await screen.findByText(/Simulated booking conflict/);
  expect(screen.queryByText("Available alternatives")).toBeNull();
  expect(screen.queryByLabelText("Available starts")).toBeNull();
  expect(screen.getByLabelText("Meeting title")).toHaveValue("Review draft");
  fireEvent.click(retry);
  await screen.findByText("Available alternatives");
  fireEvent.click(screen.getByText("13:00 – 14:00"));
  fireEvent.click(screen.getByText("Create booking"));
  await screen.findByText("Review draft");
});
