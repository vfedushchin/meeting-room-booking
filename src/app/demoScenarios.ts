import { slowDelayMs, type DemoMode } from "../shared/lib/demo";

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
        "Select New booking, enter a title and choose Create booking. A temporary competing booking causes a conflict (409) without being saved. Your draft stays open. Choose a free time and submit again.",
    },
    "load-error": {
      title: "Loading error",
      steps:
        "The first attempt to load the schedule fails. Select Retry in the error message to see the day's bookings. Use Exit demo when you're done.",
    },
    slow: {
      title: "Slow connection",
      steps: `Switch days to see the loading placeholder. Create a booking to see the save button disabled while you wait. Each request takes about ${slowDelayMs / 1000} seconds.`,
    },
  };
