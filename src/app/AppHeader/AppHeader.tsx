import type { MouseEventHandler, RefObject } from "react";
import { format } from "date-fns";
import * as Popover from "@radix-ui/react-popover";
import { CalendarCheck2, Ellipsis, Globe2, Plus } from "lucide-react";
import { demoModes, type DemoMode } from "../../shared/lib/demo";
import { useNow } from "../../shared/lib/useNow";
import { demoScenarios } from "../demoScenarios";
import styles from "./AppHeader.module.css";
import layout from "../layout.module.css";

function demoLink(mode: DemoMode, day: string) {
  const url = new URL(location.href);
  url.searchParams.set("demo", mode);
  url.searchParams.set("date", day);
  return url.href;
}
function LocalClock() {
  const now = useNow(1000);
  const localTime = format(now, "HH:mm:ss");
  return (
    <div className={styles.localClock}>
      <Globe2 aria-hidden="true" />
      <div>
        <small>Local time</small>
        <time dateTime={localTime}>{localTime}</time>
      </div>
    </div>
  );
}
type Props = {
  day: string;
  demo: DemoMode | null;
  demoOptionsOpen: boolean;
  onDemoOptionsOpenChange: (open: boolean) => void;
  onHome: MouseEventHandler<HTMLAnchorElement>;
  homeLink: RefObject<HTMLAnchorElement | null>;
  onNewBooking?: () => void;
  selectedTime?: string;
  resetPending: boolean;
  onRequestReset: () => void;
};

export function AppHeader({
  day,
  demo,
  demoOptionsOpen,
  onDemoOptionsOpenChange,
  onHome,
  homeLink,
  onNewBooking,
  selectedTime,
  resetPending,
  onRequestReset,
}: Props) {
  return (
    <header className={styles.header}>
      <div className={`${layout.wrap} ${styles.inner} row`}>
        <a
          ref={homeLink}
          className={styles.logo}
          href={import.meta.env.BASE_URL}
          aria-label="Roomly home"
          onClick={onHome}
        >
          <i aria-hidden="true">
            <CalendarCheck2 />
          </i>
          Roomly
        </a>
        <strong className={styles.roomName}>Boardroom A</strong>
        <div className={styles.tools}>
          <LocalClock />
          <button
            className={`primary ${styles.create}`}
            disabled={!onNewBooking}
            onClick={onNewBooking}
          >
            <Plus />
            {selectedTime ? "Book " + selectedTime : "New booking"}
          </button>
          <Popover.Root
            open={demoOptionsOpen}
            onOpenChange={onDemoOptionsOpenChange}
          >
            <Popover.Trigger aria-label="Demo options">
              <Ellipsis />
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                className={`${layout.popover} ${styles.demoMenu}`}
                align="end"
                collisionPadding={8}
                aria-label="Demo options"
              >
                {demoModes.map((mode) => (
                  <a
                    key={mode}
                    href={demoLink(mode, day)}
                    aria-current={demo === mode ? "true" : undefined}
                  >
                    {demoScenarios[mode].title}
                  </a>
                ))}
                <hr />
                <Popover.Close disabled={resetPending} onClick={onRequestReset}>
                  Reset demo data
                </Popover.Close>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </div>
      </div>
    </header>
  );
}
