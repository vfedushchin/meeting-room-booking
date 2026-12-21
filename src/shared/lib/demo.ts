export const slowDelayMs = 2200;
const modes = ["save-error", "conflict", "load-error", "slow"] as const;
export type DemoMode = (typeof modes)[number];
export function getDemoMode() {
  const value = new URLSearchParams(location.search).get("demo");
  return modes.find((mode) => mode === value) ?? null;
}
