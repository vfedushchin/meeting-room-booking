import { useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { save, remove } from "../../api/bookings";
import { classifyError } from "../../api/request";
import { applyConfirmedChange, refreshSchedules } from "../../api/queries";
import type { Booking, Draft } from "../../domain/booking";

type Action = { type: "save"; draft: Draft } | { type: "delete"; id: string };
export function useBookingMutation(
  original: Booking | undefined,
  close: (day?: string) => void,
) {
  const client = useQueryClient();
  const submitting = useRef(false);
  const mutation = useMutation({
    // Never queue a booking to be replayed after reconnection.
    networkMode: "always",
    retry: false,
    mutationFn: async (action: Action) => {
      if (action.type === "save") return save(action.draft, original?.id);
      await remove(action.id);
      return null;
    },
    onSuccess: async (saved) => {
      await applyConfirmedChange(client, original, saved);
      toast.success(
        saved
          ? original
            ? "Booking updated"
            : "Booking created"
          : "Booking deleted",
      );
      close(saved?.date);
    },
    onError: async (error) => {
      if (classifyError(error).needsRefresh) await refreshSchedules(client);
    },
    onSettled: () => {
      submitting.current = false;
    },
  });
  function submit(action: Action) {
    if (submitting.current) return;
    submitting.current = true;
    mutation.mutate(action);
  }
  return {
    submit,
    reset: mutation.reset,
    busy: mutation.isPending,
    saving: mutation.isPending && mutation.variables?.type === "save",
    error: classifyError(mutation.error),
  };
}
