import * as Dialog from "@radix-ui/react-dialog";
import { CircleDashed, Clock3, Trash2 } from "lucide-react";
import styles from "./BookingDialog.module.css";
import {
  bookingDuration,
  shortcutStep,
  time,
  type Span,
} from "../../domain/booking";
import { duration, meetingTitle } from "../display";
import type { useBookingForm } from "./useBookingForm";
import { BookingAlternatives } from "./BookingAlternatives";
function starts(free: Span[]) {
  const all = new Set<number>();
  for (const { start, end } of free) {
    all.add(start);
    for (
      let n = Math.ceil(start / shortcutStep) * shortcutStep;
      n <= end - bookingDuration.min;
      n += shortcutStep
    )
      all.add(n);
    all.add(end - bookingDuration.min);
  }
  return [...all];
}

export function BookingForm({
  model,
  onDelete,
}: {
  model: ReturnType<typeof useBookingForm>;
  onDelete: () => void;
}) {
  const {
    readonly,
    original,
    busy,
    saving,
    stale,
    register,
    accessibility,
    values,
    wanted,
    size,
    changeStart,
    query,
    free,
    validDay,
    options,
  } = model;
  return (
    <form noValidate onSubmit={model.onSubmit}>
      <fieldset
        disabled={readonly || busy || stale}
        onChange={model.clearError}
      >
        <label>
          Meeting title
          <input
            placeholder={meetingTitle()}
            maxLength={100}
            {...accessibility("title")}
            {...register("title")}
          />
        </label>
        <label>
          Date
          <input type="date" {...accessibility("date")} {...register("date")} />
        </label>
        <div className="row">
          <label>
            Start
            <input
              type="time"
              {...accessibility("start")}
              {...register("start")}
              onChange={(e) => changeStart(e.target.value)}
            />
          </label>
          <label>
            End
            <input type="time" {...accessibility("end")} {...register("end")} />
          </label>
        </div>
        {!readonly && (
          <div className={styles.quick}>
            {[
              bookingDuration.min,
              45,
              bookingDuration.preferred,
              90,
              bookingDuration.max,
            ].map((n) => (
              <button
                type="button"
                key={n}
                disabled={!values.start || wanted.start + n >= 1440}
                aria-pressed={size === n}
                onClick={() => model.changeDuration(n)}
              >
                {duration(n)}
              </button>
            ))}
          </div>
        )}
        <small aria-live="polite">
          <Clock3 />
          {size > 0 ? duration(size) : "—"}
        </small>
        {!readonly && model.available && (
          <select
            aria-label="Available starts"
            value=""
            onChange={(e) => model.selectStart(e.target.value)}
          >
            <option value="" disabled>
              Available start times
            </option>
            {starts(free).map((t) => (
              <option key={t}>{time(t)}</option>
            ))}
          </select>
        )}
      </fieldset>
      <div role="alert" id="validation">
        {!readonly && model.message}
      </div>
      {validDay && query.isPending && (
        <p role="status">Checking availability…</p>
      )}
      {query.isError && (
        <button type="button" onClick={() => query.refetch()}>
          Unable to load schedule. Retry
        </button>
      )}

      {options && (
        <BookingAlternatives options={options} choose={changeStart} />
      )}
      {stale && (
        <>
          <p>
            Original booking unavailable. Keep your changes in a new booking.
          </p>
          <button type="button" onClick={model.copyDraft}>
            Use as new booking
          </button>
        </>
      )}
      <footer>
        {original && !readonly && !stale && (
          <button
            type="button"
            aria-label="Delete booking"
            disabled={busy}
            onClick={onDelete}
          >
            <Trash2 />
          </button>
        )}
        <Dialog.Close disabled={busy} type="button">
          {readonly ? "Done" : "Cancel"}
        </Dialog.Close>
        {!readonly && !stale && (
          <button
            className="primary"
            type="submit"
            disabled={busy || !model.available}
          >
            {saving && (
              <CircleDashed className={styles.savingIcon} aria-hidden="true" />
            )}
            {saving ? "Saving…" : original ? "Save changes" : "Create booking"}
          </button>
        )}
      </footer>
    </form>
  );
}
