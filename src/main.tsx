import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import { App } from "./app/App";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { subscribeToBookings } from "./mocks/storage";
import {
  clearSimulatedBookings,
  refreshSchedules,
} from "./bookings/api/queries";
import { start } from "./mocks/browser";
const root = createRoot(document.getElementById("root")!);
const client = new QueryClient();
const unsubscribe = subscribeToBookings(() => void refreshSchedules(client));
if (import.meta.hot) import.meta.hot.dispose(unsubscribe);
start((mode) => {
  if (mode === "conflict") clearSimulatedBookings(client);
})
  .then((resetMockHandlers) =>
    root.render(
      <StrictMode>
        <QueryClientProvider client={client}>
          <App resetMockHandlers={resetMockHandlers} />
        </QueryClientProvider>
      </StrictMode>,
    ),
  )
  .catch(() =>
    root.render(
      <p role="alert">
        Could not start the booking service. Reload this page to retry.
      </p>,
    ),
  );
