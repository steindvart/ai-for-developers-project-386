# AGENTS.md

Call booking service (Cal.com-like): one predefined owner publishes event types, guests book free slots without sign-up. Go backend + React frontend, shipped as one Docker image.

## Commands

All tools are pinned in `mise.toml`; tasks are listed by `mise tasks`.

- `mise install && mise run setup` – tools, dependencies, git hooks.
- `mise run dev` – backend on :8080 and Vite on :5173 as background daemons; `mise run dev:stop` stops them, `mise daemons logs` shows output.
- `mise run check` – every check CI runs (linters, formatters, type check, all tests). Green `check` is the definition of done for any change.
- `mise run fix` – apply autofixes.
- `mise run test:backend` / `mise run test:frontend` – one side only.

## Layout

- `backend/` – Go module. `cmd/server` is the entry point, `internal/` holds the packages.
- `frontend/` – React 19 + Vite + TypeScript, shadcn/ui components in `src/components/ui`.
- `hk.pkl` – git hooks and the step list behind `mise run check`.

## Rules

- Commits follow Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`, `ci:`, `build:`), English subject in imperative mood. The `commit-msg` hook enforces it.
- Fix the code when a linter fails. A lint exception is narrow (one path, one rule), carries a reason, and needs a human decision.
- Human-facing docs (README, `docs/`) are written in Russian; code, comments, identifiers and commits in English.
