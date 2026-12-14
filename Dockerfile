# syntax=docker/dockerfile:1

# One image for the whole app (docs/adr/0001-single-image-go-serves-spa.md):
# the Go server answers /api and serves the frontend build from STATIC_DIR.
# Base image versions match mise.toml.

FROM node:26.15.0-alpine@sha256:86e5f875d14818ce8131f24a3e8936c20694140045b8f03b645e60534852424e AS frontend
WORKDIR /src
RUN npm install --global --no-fund --no-audit pnpm@12.29.0
# Manifests first, so the dependency layer is rebuilt only when they change.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY api/package.json api/
COPY e2e/package.json e2e/
COPY frontend/package.json frontend/
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter frontend
COPY frontend/ frontend/
RUN pnpm --filter frontend build

FROM golang:1.27.5-alpine@sha256:116c17d8c68fa18fe4d06e6701246279c4640780f2b45d91282fa33b3bc8e3b1 AS backend
WORKDIR /src
COPY backend/go.mod backend/go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod go mod download
COPY backend/ ./
RUN --mount=type=cache,target=/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server \
    && mkdir -p /out/data

FROM gcr.io/distroless/static-debian13:nonroot@sha256:8ce6dd87e9823c5b48dcfb2c8604714ccb351ce59607327bcc4957448da279b5
WORKDIR /app
COPY --from=backend /out/server /app/server
COPY --from=frontend /src/frontend/dist /app/static
COPY --from=backend --chown=65532:65532 /out/data /data
ENV PORT=8080 \
    DATABASE_PATH=/data/app.db \
    STATIC_DIR=/app/static
# 65532 is the nonroot user of distroless images.
USER 65532:65532
EXPOSE 8080
ENTRYPOINT ["/app/server"]
