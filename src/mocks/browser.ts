import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";
import { finishDemo } from "../shared/lib/demo";
export async function start() {
  const worker = setupWorker(
    ...handlers(undefined, undefined, undefined, finishDemo),
  );
  await worker.start({
    quiet: true,
    onUnhandledFrame: "bypass",
    serviceWorker: { url: import.meta.env.BASE_URL + "mockServiceWorker.js" },
  });
  return () => worker.resetHandlers(...handlers(null));
}
