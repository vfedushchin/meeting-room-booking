import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";
export async function start() {
  const worker = setupWorker(...handlers());
  await worker.start({
    quiet: true,
    onUnhandledFrame: "bypass",
    serviceWorker: { url: import.meta.env.BASE_URL + "mockServiceWorker.js" },
  });
  return () => worker.resetHandlers(...handlers(null));
}
