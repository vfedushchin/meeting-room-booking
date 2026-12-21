import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";
export function start() {
  return setupWorker(...handlers()).start({
    quiet: true,
    onUnhandledFrame: "bypass",
    serviceWorker: { url: import.meta.env.BASE_URL + "mockServiceWorker.js" },
  });
}
