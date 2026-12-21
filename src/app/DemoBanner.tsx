import type { MouseEventHandler } from "react";
import { FlaskConical } from "lucide-react";
import { slowDelayMs, type DemoMode } from "../shared/lib/demo";
import styles from "./DemoBanner.module.css";

export const demoScenarios: Record<DemoMode, { title: string; steps: string }> =
  {
    "save-error": {
      title: "Save error",
      steps:
        "Select New booking, enter a title and choose Create booking. The first save fails. Your draft stays open. Choose Create booking again to save it.",
    },
    conflict: {
      title: "Booking conflict",
      steps:
        "Select New booking, enter a title and choose Create booking. Another meeting takes that time (409). Your draft stays open. Choose a free time and submit again.",
    },
    "load-error": {
      title: "Loading error",
      steps:
        "The first attempt to load the schedule fails. Select Retry in the error message to see the day's bookings.",
    },
    slow: {
      title: "Slow connection",
      steps: `Switch days to see the loading placeholder. Create a booking to see the save button disabled while you wait. Each request takes about ${slowDelayMs / 1000} seconds.`,
    },
  };

type Props = {
  mode: DemoMode;
  onExit: MouseEventHandler<HTMLAnchorElement>;
  unavailable: boolean;
  onChangeDay?: () => void;
};
export function DemoBanner({ mode, unavailable, onExit, onChangeDay }: Props) {
  const { title, steps } = demoScenarios[mode];
  const needsBooking = mode === "conflict" || mode === "save-error";
  return (
    <section className={styles.banner} aria-labelledby="demo-title">
      <div className={styles.heading}>
        <FlaskConical aria-hidden="true" />
        <h2 id="demo-title">Demo mode · {title}</h2>
        <a href={import.meta.env.BASE_URL} onClick={onExit}>
          Exit demo
        </a>
      </div>
      {unavailable && needsBooking && (
        <div className={styles.hint}>
          No bookable time on this date.{" "}
          {onChangeDay ? (
            <button type="button" onClick={onChangeDay}>
              Find another day
            </button>
          ) : (
            "Choose a day with free time."
          )}
        </div>
      )}
      <p>{steps}</p>
      {mode !== "slow" && (
        <small>Reload the page to repeat this one-time error.</small>
      )}
    </section>
  );
}
