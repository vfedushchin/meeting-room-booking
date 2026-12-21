export const slowDelayMs = 2200;
export const demoModes = [
  "save-error",
  "conflict",
  "load-error",
  "slow",
] as const;
export type DemoMode = (typeof demoModes)[number];
export function getDemoMode() {
  const value = new URLSearchParams(location.search).get("demo");
  return demoModes.find((mode) => mode === value) ?? null;
}
