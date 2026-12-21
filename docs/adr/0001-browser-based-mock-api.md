# Run the mock booking API in the browser

The demo must exercise HTTP failures and survive reloads on static hosting. The client uses fetch, and MSW intercepts booking requests and stores bookings in localStorage. Each mutation validates the latest stored schedule using the same domain rules as the form.

## Considered options

An in-memory store loses changes on reload. A hosted backend could coordinate concurrent writes across devices but would require a separate deployment.

## Consequences

Data stays in one browser profile and origin. Storage events refresh other tabs, but simultaneous writes can still overwrite each other. A deterministic conflict scenario exercises HTTP 409 recovery. A shared service must enforce conflicts atomically when replacing the mock.
