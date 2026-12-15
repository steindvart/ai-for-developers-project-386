# Coding standards

Rules a reviewer checks on every change. Vocabulary comes from `GLOSSARY.md`; decisions from `docs/adr/`.

## Workflow

- Contract first: edit TypeSpec in `api/`, run `mise run gen`, then change backend and frontend. Generated files change only through `mise run gen`.
- Build test-first at the seams named in the spec's Testing Decisions: slot calculation, the HTTP API, frontend pages, the browser scenario.
- Name things with glossary terms in their English form: `Owner`, `Guest`, `EventType`, `WorkingHours`, `BookingWindow`, `SlotStep`, `Slot`, `Booking`, `OwnerArea`.

## Go (`backend/`)

- Packages and their direction of dependency:
  - `cmd/server` – wiring and configuration from environment variables only.
  - `internal/booking` – the domain: schedule rules, slot calculation, the service, domain errors. Imports only the standard library.
  - `internal/storage/sqlite` – the store behind the domain's storage interface, migrations embedded with goose.
  - `internal/demo` – sample event types and a booking for an empty calendar, seeded at startup when `SEED_DEMO=true`.
  - `internal/httpapi` – generated server code plus handlers that translate between API types and the domain, and static file serving.
  - `httpapi`, `sqlite` and `demo` depend on `booking`; `booking` depends on none of them.
- Time comes from an injected clock (`booking.Clock`). Store and transport instants in UTC; convert to the owner time zone only inside schedule calculation.
- Domain failures are sentinel errors (`booking.ErrSlotTaken` and friends) matched with `errors.Is`. Wrap other errors with `fmt.Errorf("context: %w", err)`. Mapping errors to `Problem` codes lives in one function in `httpapi`.
- I/O functions take `context.Context` first. Log with `log/slog`.
- Tests are black-box (`package foo_test`), table-driven where cases vary by data, and use real collaborators: the real handler through `httptest`, a real SQLite file in `t.TempDir()`, a fixed clock. Every API test response is validated against the OpenAPI document.

## TypeScript and React (`frontend/`)

- Function components with named exports; file names in kebab-case. Route pages in `src/pages`, shared components in `src/components`, shadcn/ui primitives in `src/components/ui` (add them with `pnpm dlx shadcn@latest add <name>`).
- Every API call goes through the generated SDK in `src/api/generated`, usually via its TanStack Query options. A mutation invalidates the queries whose data it changes.
- Dates and times render in the owner time zone from `GET /api/owner`, with `Intl.DateTimeFormat` in the `ru-RU` locale.
- Forms show server `fieldErrors` next to the matching field.
- Tests query by role and accessible name (Testing Library). Network is replaced at the `fetch` boundary with MSW handlers whose bodies are typed with the generated types.

## End-to-end

- Playwright drives the real server and database with no API mocking. Each test creates its own data with unique ids so tests stay independent.
