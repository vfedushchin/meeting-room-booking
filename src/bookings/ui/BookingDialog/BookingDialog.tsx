import dialog from "../../../shared/ui/dialog/Dialog.module.css";
import styles from "./BookingDialog.module.css";
import { useState, type RefObject } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Confirm } from "../../../shared/ui/dialog/Confirm";
import { range, meetingTitle } from "../display";
import { span } from "../../domain/booking";
import { useBookingForm, type BookingProps } from "./useBookingForm";
import { BookingForm } from "./BookingForm";
export function BookingDialog(
  props: BookingProps & { fallbackFocus: RefObject<HTMLButtonElement | null> },
) {
  const model = useBookingForm(props);
  const { busy, isDirty, original, readonly } = model;
  const { close, fallbackFocus } = props;
  const [opener] = useState(() => document.activeElement);
  const [confirm, setConfirm] = useState<"delete" | "discard">();
  function dismiss() {
    if (!busy) {
      if (isDirty) setConfirm("discard");
      else close();
    }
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
            e.preventDefault();
            if (
              opener instanceof HTMLElement &&
              opener.isConnected &&
              !opener.matches(":disabled") &&
              opener !== document.body
            ) {
              opener.focus();
              if (document.activeElement === opener) return;
            }
            fallbackFocus.current?.focus();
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
              This meeting has {model.startedInPast ? "ended" : "started"} and
              is read-only.
            </p>
          )}

          <BookingForm model={model} onDelete={() => setConfirm("delete")} />
          {confirm && (
            <Confirm
              title={
                confirm === "delete"
                  ? "Delete booking?"
                  : "Discard unsaved changes?"
              }
              body={
                confirm === "delete" && original
                  ? meetingTitle(original.title) +
                    " · " +
                    original.date +
                    " · " +
                    range(span(original))
                  : "Changes to this draft will be lost."
              }
              action={confirm === "delete" ? "Delete" : "Discard changes"}
              close={() => setConfirm(undefined)}
              confirm={() =>
                confirm === "delete" ? model.deleteBooking() : close()
              }
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
