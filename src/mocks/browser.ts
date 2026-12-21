import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";
import { finishDemo } from "../shared/lib/demo";
export async function start() {
  const worker = setupWorker(
    ...handlers(undefined, undefined, undefined, (mode) => {
      // Keep the instructions in view while the user retries the initial load.
      if (mode !== "load-error") finishDemo();
    }),
  );
  await worker.start({
    quiet: true,
    onUnhandledFrame: "bypass",
    serviceWorker: { url: import.meta.env.BASE_URL + "mockServiceWorker.js" },
  });
  return () => worker.resetHandlers(...handlers(null));
}
