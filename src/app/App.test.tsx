import { render, screen, fireEvent } from "@testing-library/react";
import { it, expect, beforeAll, afterAll, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { setupServer } from "msw/node";
import { handlers } from "../mocks/handlers";
import { App } from "./App";
const server = setupServer(...handlers(null, () => new Date(), 0));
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
  server.use(...handlers("conflict", () => new Date(), 0));
  await propose();
  await screen.findByText(/just booked/);
  expect(screen.getByPlaceholderText("Untitled meeting")).toHaveValue(
    "After lunch",
  );
  expect(screen.getByLabelText("End")).toHaveValue("15:45");
  fireEvent.click(screen.getByText("13:15 – 14:00"));
  fireEvent.click(screen.getByText("Create booking"));
  await screen.findByText("After lunch");
});
