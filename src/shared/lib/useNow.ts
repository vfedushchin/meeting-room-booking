import { useState, useEffect } from "react";
export function useNow() {
  const [now, set] = useState(() => new Date());
  useEffect(() => {
    let timer: number;
    function refresh() {
      clearTimeout(timer);
      set(new Date());
      timer = window.setTimeout(refresh, 60000 - (Date.now() % 60000));
    }
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return now;
}
