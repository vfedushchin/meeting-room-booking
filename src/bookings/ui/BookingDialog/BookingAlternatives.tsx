import { time, type Span } from "../../domain/booking";
import { range } from "../display";
import styles from "./BookingDialog.module.css";
export function BookingAlternatives({
  options,
  choose,
}: {
  options: Span[];
  choose: (value: string) => void;
}) {
  return (
    <div className={styles.quick}>
      {options.length
        ? "Available alternatives"
        : "No matching openings on this day."}
      {options.map((option) => (
        <button
          type="button"
          key={option.start}
          onClick={() => choose(time(option.start))}
        >
          {range(option)}
        </button>
      ))}
    </div>
  );
}
