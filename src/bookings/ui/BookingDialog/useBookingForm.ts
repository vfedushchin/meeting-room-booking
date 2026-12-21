import { useState, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { schedule } from "../../api/queries";
import { useBookingMutation } from "./useBookingMutation";
import {
  alternatives,
  validDuration,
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
} from "../../domain/booking";

export type BookingProps = {
  item: Booking | Span;
  day: string;
  now: Date;
  close: (target?: string) => void;
};

export function useBookingForm({ item, day, now, close }: BookingProps) {
  const [copy, setCopy] = useState(false);
  const original = "id" in item && !copy ? item : undefined;
  const [readonly] = useState(
    () => !!original && status(original, new Date()) !== "Upcoming",
  );
  const [showRules, setShowRules] = useState(false);
  const mutation = useBookingMutation(original, close);
  const { busy, error } = mutation;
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

  const context = {
    bookings: query.data ?? [],
    now: submittedAt > now ? submittedAt : now,
    excludeBookingId: original?.id,
  };
  const available = !!query.data && !query.isError;
  const free = available ? gaps(values.date, context) : [];
  const wanted = span(values);
  const size = values.start && values.end ? lengthOf(wanted) : 0;
  // The cache can already contain our confirmed write while the dialog
  // waits for the schedule refresh. It is not a conflict with this draft.
  const issue =
    !busy && available && draftSchema.safeParse(values).success
      ? validate(values, context)
      : undefined;
  const stale =
    error.stale ||
    (!!original && !readonly && status(original, now) !== "Upcoming");
  const conflict = issue?.field === "conflict" || error.conflict;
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
  const fieldError = (field: keyof Draft) =>
    errors[field]?.message ?? error.fields?.[field];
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
        ((rule?.field === "conflict" || error.conflict) &&
          (field === "start" || field === "end"));
    return {
      "aria-invalid": !!invalid,
      "aria-describedby": invalid ? "validation" : undefined,
    };
  }

  const onSubmit = handleSubmit((draft) => {
    setShowRules(true);
    if (busy || readonly || stale || !available) return;
    const instant = new Date();
    setSubmittedAt(instant);
    if (!validate(draft, { ...context, now: instant }))
      mutation.submit({ type: "save", draft });
  });
  function copyDraft() {
    setCopy(true);
    mutation.reset();
    setShowRules(true);
    if (dayOf(now) > values.date)
      setValue("date", dayOf(now), { shouldDirty: true });
  }
  function changeDuration(minutes: number) {
    setShowRules(true);
    mutation.reset();
    setValue("end", time(wanted.start + minutes), {
      shouldValidate: true,
      shouldDirty: true,
    });
  }
  return {
    original,
    readonly,
    startedInPast: !!original && status(original, now) === "Past",
    stale,
    busy,
    saving: mutation.saving,
    isDirty,
    available,
    query,
    validDay,
    values,
    wanted,
    size,
    register,
    accessibility,
    message:
      (errorField && fieldError(errorField)) || error.message || rule?.message,
    options:
      available && !readonly && !busy && conflict && touched && !stale
        ? alternatives(wanted, free)
        : undefined,
    free,
    onSubmit,
    changeStart,
    changeDuration,
    copyDraft,
    selectStart: (value: string) => {
      setShowRules(true);
      changeStart(value);
    },
    clearError: () => {
      if (!stale) mutation.reset();
    },
    deleteBooking: () => {
      if (original && !stale)
        mutation.submit({ type: "delete", id: original.id });
    },
  };
}
