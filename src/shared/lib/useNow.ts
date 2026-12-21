import { useState, useEffect } from "react";
export function useNow(intervalMs = 60_000) {
  const [now, set] = useState(() => new Date());
  useEffect(() => {
    let timer: number;
    function refresh() {
      clearTimeout(timer);
      set(new Date());
      timer = window.setTimeout(
        refresh,
        intervalMs - (Date.now() % intervalMs),
      );
    }
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [intervalMs]);
  return now;
}
