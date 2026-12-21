# Roomly — Boardroom A

[**Live demo**](https://vfedushchin.github.io/meeting-room-booking/) · [Repository](https://github.com/vfedushchin/meeting-room-booking) · [Specification](https://github.com/vfedushchin/meeting-room-booking/issues/1) · [Delivery checklist](https://github.com/vfedushchin/meeting-room-booking/issues/12)

Pick a free interval above the schedule or click a start time on the timeline. The highlighted booking can be shorter than the opening. Select the highlight or the header action to review the time, choose a duration, optionally name the meeting and save. Open a meeting to inspect it, move it to another day or delete it.

![Quick schedule showing a day in Boardroom A](docs/preview.png)

## Run locally

Use Node.js 24 and npm. Run these commands from the repository root and open the local URL printed by Vite. Use localhost or HTTPS for service workers.

```sh
npm ci
npm run dev
```

The first visit seeds five days relative to local today. Tomorrow includes openings, day +2 is empty and day +3 is full. Use **Demo options → Reset demo data** to recreate the schedule. This replaces all Roomly bookings for this origin after confirmation.

## Rules and examples

- Every day runs from 09:00 to 18:00. Meetings last 30–120 minutes. Adjacent bookings can share an endpoint. Only upcoming meetings can change. See the [glossary](GLOSSARY.md).
- Time shortcuts include quarter hours and exact gap boundaries. Enter any minute manually. At 10:00:30 the earliest possible start is 10:01. A suggested meeting lasts up to one hour.
- At 10:20 on the initial day, select 15:00–16:15. Review the proposed hour, choose 45 minutes and save. The remaining 15:45–16:15 becomes available.
- Titles are optional, trimmed and limited to 100 characters. Blank titles display as **Untitled meeting**. The overview counts the entire working day, including elapsed time. Automatic search checks the next 30 days. Manual navigation has no such limit.

## Try failure recovery

Each demo banner explains the action and expected result. If the selected date has no bookable time, use **Find another day** for the save and conflict demos. **Exit demo** clears the URL and returns to today without reloading or deleting stored bookings.

Choose a scenario from **Demo options** (⋯) to try it on the selected date, or append a query string to the app URL. Combine a mode with `&date=YYYY-MM-DD` to start on a specific day.

| Query              | What to try                                                                                                                                                     |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `?demo=conflict`   | Create a valid meeting. The mock temporarily marks the requested interval as booked without saving it. The draft stays open. Choose another interval and retry. |
| `?demo=load-error` | Retry the first failed schedule request.                                                                                                                        |
| `?demo=save-error` | Retry the first failed write without retyping the title.                                                                                                        |
| `?demo=slow`       | Inspect loading and pending states with a 2.2-second delay.                                                                                                     |

After a conflict Roomly suggests up to three distinct free intervals, ordered by proximity to the requested start. For each interval it picks the nearest start that fits the original duration, down to the minute. If a concurrent change has already reopened the rejected time, Roomly suggests at most one nearby alternative from that opening, never the rejected time itself.

Offline writes fail immediately and keep the draft open. Reconnect and submit again to retry. Requests time out after 12 seconds. If a write times out, check the schedule before retrying because the server may have received it.

Confirmed changes update cached days and search results before a refresh. If the refresh fails, the last known schedule remains visible with a warning. Time choices and conflict alternatives stay unavailable until the schedule reloads successfully.

Save error removes the banner and the `demo` URL parameter after the simulated error. Booking conflict keeps its banner and temporary competing booking until successful recovery or exit. The competing booking is never saved and disappears on reload. Both failure modes preserve the draft. Select the scenario again from **Demo options** to re-arm it. Loading error fails once but keeps the banner and URL through Retry and date changes. Loading error and Slow connection stay active until you exit or switch scenarios.

## Architecture

React and Vite serve a single screen. The URL owns the selected date. TanStack Query caches schedules. React Hook Form and Zod handle input, and pure [domain functions](src/bookings/domain/booking.ts) evaluate the rules with an explicit clock. The form and mock server each check their own current schedule. Writes refresh queries after server confirmation.

The UI keeps component-specific files together: [AppHeader](src/app/AppHeader), [DemoBanner](src/app/DemoBanner), [BookingDialog](src/bookings/ui/BookingDialog) (including its form, alternatives, and hooks), and [Timeline](src/bookings/ui/Timeline). Shared dialog UI lives in [shared/ui/dialog](src/shared/ui/dialog).

The [fetch client](src/bookings/api/bookings.ts) uses these routes relative to the application base.

| Method | Path                                                                         | Success            |
| ------ | ---------------------------------------------------------------------------- | ------------------ |
| GET    | `api/bookings?date=YYYY-MM-DD` or `?from=YYYY-MM-DD&to=YYYY-MM-DD` inclusive | 200, booking array |
| POST   | `api/bookings`                                                               | 201, booking       |
| PATCH  | `api/bookings/:id`                                                           | 200, booking       |
| DELETE | `api/bookings/:id`                                                           | 204                |

Send date, start and end (HH:mm), and optional title. The server assigns a string ID. Errors contain a code, message and optional fields. A 409 signals a collision or a meeting that has started. The client distinguishes invalid input, missing bookings, server failures and connection errors.

### Constraints and future work

[Browser MSW and storage](docs/adr/0001-browser-based-mock-api.md) keep the demo self-contained. Data is local to a browser profile and origin. Other tabs refresh on storage changes. Concurrent writes are not atomic. A shared office deployment would need transactional checks, authorization and [an explicit room time zone](docs/adr/0002-local-time-and-minute-intervals.md).

### Accessibility

Use Tab and Enter to choose an interval, open the form and save. Escape dismisses a dialog and asks before discarding edits. The mobile date opens a calendar and the booking action stays at the bottom. The timeline respects reduced motion. Browser checks cover Chrome. Screen reader and real-device testing remain follow-up work.

## Verification and deployment

- `npm run check` runs `typecheck`, `lint`, `format:check`, `test` and `build`. Run `npm run format` to apply Prettier.
- `npm test` runs the domain, HTTP and React integration suites.
- `npx playwright install chromium` then `npm run test:e2e` builds under `/meeting-room-booking/` and runs production preview on port 5197 at widths 320, 800 and 1280. To use installed Chrome, run `PW_CHANNEL=chrome npm run test:e2e`.
- `npm run build` and `npm run preview` build and serve the root path locally.
- [CI](.github/workflows/ci.yml) checks pushes and pull requests. CI builds with the Pages base path and runs Playwright against that same build. Pushes package the tested `dist` directory as a Pages artifact. Only successful pushes to `main` can deploy to the [Pages URL](https://vfedushchin.github.io/meeting-room-booking/). The Pages source is GitHub Actions.

## Time and AI use

**Total time spent on the assignment: 5 hours.**

Codex assisted with requirements, UI exploration, implementation, testing and review. [AI conversation](AI-CHAT.md) contains the original assignment and prototype exchanges through the review, with privacy-sensitive paths removed.
