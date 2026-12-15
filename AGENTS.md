# AGENTS.md

Call booking service (Cal.com-like): one predefined owner publishes event types, guests book free slots without sign-up. Go backend + React frontend, shipped as one Docker image.

## Commands

All tools are pinned in `mise.toml`; tasks are listed by `mise tasks`.

- `mise install && mise run setup` – tools, dependencies, git hooks.
- `mise run dev` – backend on :8080 and Vite on :5173 as background daemons; `mise run dev:stop` stops them, `mise daemons logs` shows output.
- `mise run check` – every check CI runs (linters, formatters, type check, all tests). Green `check` is the definition of done for any change.
- `mise run fix` – apply autofixes.
- `mise run gen` – regenerate the contract chain: `api/main.tsp` → `api/openapi.yaml` → Go server and TypeScript client. The `gen-check` step of `mise run check` fails when generated files differ from its output.
- `mise run test:backend` / `mise run test:frontend` – one side only.
- `mise run e2e` – Playwright scenarios against a freshly built server on a free port with a temporary database (also a step of `check`). `mise run e2e:docker` runs them against a container of the root `Dockerfile`.

## Layout

- `api/` – TypeSpec contract (`main.tsp`), the source of truth for the API; also runs the client generator, which needs TypeScript 6.
- `backend/` – Go module. `cmd/server` is the entry point, `internal/` holds the packages.
- `frontend/` – React 19 + Vite + TypeScript, shadcn/ui components in `src/components/ui`.
- `e2e/` – Playwright scenarios; tests share one calendar, so they run one at a time.
- `Dockerfile` – the single image: the server serves `/api` and the frontend build from `STATIC_DIR`.
- `hk.pkl` – git hooks and the step list behind `mise run check`.
- `render.yaml` – Render Blueprint for the deploy; `.mcp.json` (Claude Code) and `opencode.json` (OpenCode) connect the Render MCP server with the key from `RENDER_API_KEY`, never a literal key.

## Rules

- Commits follow Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`, `ci:`, `build:`), English subject in imperative mood. The `commit-msg` hook enforces it.
- Releases come from the release-please PR that the bot keeps open on `main`, built from Conventional Commits (config in `release-please-config.json`); merging it tags the release. Never bump versions or edit `CHANGELOG.md` by hand.
- A commit that implements a ticket ends its subject with the ticket number: `feat: book a free slot (#12)`.
- Code follows `docs/CODING_STANDARDS.md`; read it before writing code.
- Generated files change only through `mise run gen`, never by hand: `api/openapi.yaml`, `backend/internal/httpapi/api.gen.go`, `frontend/src/api/generated/`. To change the API, edit `api/main.tsp`.
- Fix the code when a linter fails. A lint exception is narrow (one path, one rule), carries a reason, and needs a human decision.
- Human-facing docs (README, `docs/adr/`, `GLOSSARY.md`) and issues are written in Russian; agent-facing docs (`AGENTS.md`, `docs/agents/`, `docs/CODING_STANDARDS.md`), code, comments, identifiers and commits in English.
- `pnpm-lock.yaml` lives at the repo root: commit it together with any `package.json` change.

## Agent skills

Engineering skills from `mattpocock/skills` live in `.agents/skills/` (Claude Code reads them through `.claude/skills/`), pinned in `skills-lock.json`. Work goes through one loop: `/wayfinder` or `/grill-with-docs` to agree on the task, `/to-spec` for the spec issue, `/to-tickets` to split it, `/implement-spec` with `/tdd` to build it.

### Issue tracker

GitHub Issues of `steindvart/ai-for-developers-project-386`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default roles, each label named after its role (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` at the repo root and decisions in `docs/adr/`. See `docs/agents/domain.md`.
