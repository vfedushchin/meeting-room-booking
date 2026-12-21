import type { MouseEventHandler } from "react";
import { FlaskConical } from "lucide-react";
import { demoEndsAfter, type DemoMode } from "../../shared/lib/demo";
import { demoScenarios } from "../demoScenarios";
import styles from "./DemoBanner.module.css";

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
      {demoEndsAfter[mode] === "failure" && (
        <small>
          This demo ends after one error. To repeat it, select it again from
          Demo options.
        </small>
      )}
      {demoEndsAfter[mode] === "recovery" && (
        <small>
          The simulated booking disappears after a successful retry or when you
          exit the demo.
        </small>
      )}
    </section>
  );
}
