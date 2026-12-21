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
