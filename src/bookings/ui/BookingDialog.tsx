import dialog from "../../shared/ui/Dialog.module.css";
import styles from "./BookingDialog.module.css";
import { useState, useRef } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Clock3, Trash2, X } from "lucide-react";
import { Confirm } from "../../shared/ui/Confirm";
import { ApiError } from "../../shared/api/request";
import { duration, range } from "../../shared/lib/display";
import { save, remove, schedule } from "../api/bookings";
import {
  alternatives,
  bookingDuration,
  validDuration,
  shortcutStep,
  dateSchema,
  draftSchema,
  dayOf,
  gaps,
  lengthOf,
  minutes,
  span,
  status,
  time,
  validate,
  type Booking,
  type Draft,
  type Span,
} from "../domain/booking";

type Props = {
  item: Booking | Span;
  day: string;
  now: Date;
  close: (target?: string) => void;
};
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
export function BookingDialog({ item, day, now, close }: Props) {
  const [copy, setCopy] = useState(false);
  const original = "id" in item && !copy ? item : undefined;
  const [readonly] = useState(
    () => !!original && status(original, new Date()) !== "Upcoming",
  );
  const [confirm, setConfirm] = useState<"delete" | "discard">();
  const [showRules, setShowRules] = useState(false);
  const [opener] = useState(() => document.activeElement);
  const client = useQueryClient();
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isDirty, touchedFields, isSubmitted },
  } = useForm<Draft>({
    defaultValues:
      "id" in item
        ? {
            title: item.title ?? "",
            date: item.date,
            start: item.start,
            end: item.end,
          }
        : {
            date: day,
            start: time(item.start),
            end: time(item.end),
            title: "",
          },
    resolver: zodResolver(draftSchema),
    mode: "onTouched",
  });
  const values = useWatch({ control }) as Draft;
  const lastDuration = useRef<number>(
    lengthOf("id" in item ? span(item) : item),
  );
  const [submittedAt, setSubmittedAt] = useState(now);
  const validDay = dateSchema.safeParse(values.date).success;
  const query = useQuery({ ...schedule(values.date), enabled: validDay });
  const free = gaps(values.date, query.data ?? [], now, original?.id);
  const wanted = span(values);
  const size = values.start && values.end ? lengthOf(wanted) : 0;
  const issue =
    query.data && draftSchema.safeParse(values).success
      ? validate(
          values,
          query.data,
          submittedAt > now ? submittedAt : now,
          original?.id,
        )
      : undefined;
  const submitting = useRef(false);
  const mutation = useMutation({
    onSettled: () => {
      submitting.current = false;
    },
    mutationFn: (draft: Draft | null) =>
      draft ? save(draft, original?.id) : remove(original!.id).then(() => null),
    onSuccess: async (result) => {
      await client.invalidateQueries({ queryKey: ["bookings"] });
      toast.success(
        result
          ? original
            ? "Booking updated"
            : "Booking created"
          : "Booking deleted",
      );
      close(result?.date);
    },
    onError: async (error) => {
      if (
        error instanceof ApiError &&
        ["BOOKING_CONFLICT", "BOOKING_STARTED", "BOOKING_NOT_FOUND"].includes(
          error.code,
        )
      )
        await client.invalidateQueries({ queryKey: ["bookings"] });
    },
  });
  const busy = mutation.isPending;
  const code =
    mutation.error instanceof ApiError ? mutation.error.code : undefined;
  const started =
    !!original &&
    !readonly &&
    (status(original, now) !== "Upcoming" || code === "BOOKING_STARTED");
  const stale = started || code === "BOOKING_NOT_FOUND";
  const conflict = issue?.field === "conflict" || code === "BOOKING_CONFLICT";
  const options = alternatives(wanted, free);
  function changeStart(value: string) {
    if (validDuration(size)) lastDuration.current = size;
    setValue("start", value, {
      shouldDirty: true,
      shouldValidate: !!touchedFields.start || isSubmitted,
    });
    if (value) {
      const end = minutes(value) + lastDuration.current;
      setValue("end", end < 1440 ? time(end) : "", {
        shouldDirty: true,
        shouldValidate: !!touchedFields.end || isSubmitted,
      });
    }
    mutation.reset();
  }
  function dismiss() {
    if (!busy) {
      if (isDirty) setConfirm("discard");
      else close();
    }
  }
  const serverError =
    mutation.error instanceof ApiError ? mutation.error : undefined;
  const fieldError = (field: keyof Draft) =>
    errors[field]?.message ?? serverError?.fields?.[field];
  const errorField = (["title", "date", "start", "end"] as const).find(
    fieldError,
  );
  const touched =
    showRules ||
    isSubmitted ||
    touchedFields.date ||
    touchedFields.start ||
    touchedFields.end;
  const rule = touched ? issue : undefined;
  function accessibility(field: keyof Draft) {
    const invalid = errorField
      ? field === errorField
      : rule?.field === field ||
        ((rule?.field === "conflict" || code === "BOOKING_CONFLICT") &&
          (field === "start" || field === "end"));
    return {
      "aria-invalid": !!invalid,
      "aria-describedby": invalid ? "validation" : undefined,
    };
  }
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) dismiss();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={dialog.shade} />
        <Dialog.Content
          className={`${dialog.dialog} ${styles.form}`}
          onCloseAutoFocus={(e) => {
            if (opener instanceof HTMLElement && opener.isConnected) {
              e.preventDefault();
              opener.focus();
            } else
              document
                .querySelector<HTMLButtonElement>("#schedule-date")
                ?.focus();
          }}
        >
          <div className="row">
            <Dialog.Title>
              {readonly
                ? "Booking details"
                : original
                  ? "Edit booking"
                  : "New booking"}
            </Dialog.Title>
            <Dialog.Close aria-label="Close" disabled={busy}>
              <X />
            </Dialog.Close>
          </div>
          <Dialog.Description>Boardroom A · Local time</Dialog.Description>
          {readonly && (
            <p>
              This meeting has{" "}
              {original && status(original, now) === "Past"
                ? "ended"
                : "started"}{" "}
              and is read-only.
            </p>
          )}
          <form
            noValidate
            onSubmit={handleSubmit((d) => {
              setShowRules(true);
              if (
                !submitting.current &&
                !busy &&
                !readonly &&
                !stale &&
                query.data &&
                !query.isError
              ) {
                const instant = new Date();
                setSubmittedAt(instant);
                if (validate(d, query.data, instant, original?.id)) return;
                submitting.current = true;
                mutation.mutate(d);
              }
            })}
          >
            <fieldset
              disabled={readonly || busy || stale}
              onChange={() => {
                if (!stale) mutation.reset();
              }}
            >
              <label>
                Meeting title
                <input
                  placeholder="Untitled meeting"
                  maxLength={100}
                  {...accessibility("title")}
                  {...register("title")}
                />
              </label>
              <label>
                Date
                <input
                  type="date"
                  {...accessibility("date")}
                  {...register("date")}
                />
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
                  <input
                    type="time"
                    {...accessibility("end")}
                    {...register("end")}
                  />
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
                      onClick={() => {
                        setShowRules(true);
                        mutation.reset();
                        setValue("end", time(wanted.start + n), {
                          shouldValidate: true,
                          shouldDirty: true,
                        });
                      }}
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
              {!readonly && query.data && (
                <select
                  aria-label="Available starts"
                  value=""
                  onChange={(e) => {
                    setShowRules(true);
                    changeStart(e.target.value);
                  }}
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
              {!readonly &&
                ((errorField && fieldError(errorField)) ||
                  mutation.error?.message ||
                  rule?.message)}
            </div>
            {validDay && query.isPending && (
              <p role="status">Checking availability…</p>
            )}
            {query.isError && (
              <button type="button" onClick={() => query.refetch()}>
                Unable to load schedule. Retry
              </button>
            )}
            {!readonly && !busy && conflict && touched && !stale && (
              <div className={styles.quick}>
                {options.length
                  ? "Available alternatives"
                  : "No matching openings on this day."}
                {options.map((s) => (
                  <button
                    type="button"
                    key={s.start}
                    onClick={() => changeStart(time(s.start))}
                  >
                    {range(s)}
                  </button>
                ))}
              </div>
            )}
            {stale && (
              <>
                <p>
                  Original booking unavailable. Keep your changes in a new
                  booking.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCopy(true);
                    mutation.reset();
                    setShowRules(true);
                    setValue(
                      "date",
                      dayOf(now) > values.date ? dayOf(now) : values.date,
                      { shouldDirty: true },
                    );
                  }}
                >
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
                  onClick={() => setConfirm("delete")}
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
                  disabled={busy || !query.data || query.isError}
                >
                  {busy
                    ? "Saving…"
                    : original
                      ? "Save changes"
                      : "Create booking"}
                </button>
              )}
            </footer>
          </form>
          {confirm && (
            <Confirm
              title={
                confirm === "delete"
                  ? "Delete booking?"
                  : "Discard unsaved changes?"
              }
              body={
                confirm === "delete" && original
                  ? (original.title || "Untitled meeting") +
                    " · " +
                    original.date +
                    " · " +
                    range(span(original))
                  : "Changes to this draft will be lost."
              }
              action={confirm === "delete" ? "Delete" : "Discard changes"}
              close={() => setConfirm(undefined)}
              confirm={() =>
                confirm === "delete" ? mutation.mutate(null) : close()
              }
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
