import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";
import { finishDemo, type DemoMode } from "../shared/lib/demo";
export async function start(onDemoFinished: (mode: DemoMode) => void) {
  const worker = setupWorker(
    ...handlers({
      onDemoFinished: (mode) => {
        onDemoFinished(mode);
        finishDemo();
      },
    }),
  );
  await worker.start({
    quiet: true,
    onUnhandledFrame: "bypass",
    serviceWorker: { url: import.meta.env.BASE_URL + "mockServiceWorker.js" },
  });
  return () => worker.resetHandlers(...handlers({ mode: null }));
}
