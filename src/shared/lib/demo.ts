export const slowDelayMs = 2200;
export const demoModes = [
  "save-error",
  "conflict",
  "load-error",
  "slow",
] as const;
export type DemoMode = (typeof demoModes)[number];
const demoModeChange = new EventTarget();

export function subscribeToDemoMode(onChange: () => void) {
  demoModeChange.addEventListener("change", onChange);
  return () => demoModeChange.removeEventListener("change", onChange);
}

export function notifyDemoModeChange() {
  demoModeChange.dispatchEvent(new Event("change"));
}

export function finishDemo() {
  const url = new URL(location.href);
  url.searchParams.delete("demo");
  history.replaceState(history.state, "", url);
  notifyDemoModeChange();
}

export function getDemoMode() {
  const value = new URLSearchParams(location.search).get("demo");
  return demoModes.find((mode) => mode === value) ?? null;
}
