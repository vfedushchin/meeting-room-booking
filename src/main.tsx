import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import { App } from "./app/App";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { start } from "./mocks/browser";
const root = createRoot(document.getElementById("root")!);
const client = new QueryClient();
start()
  .then(() =>
    root.render(
      <StrictMode>
        <QueryClientProvider client={client}>
          <App />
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
