// Command server runs the call booking HTTP service.
package main

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

	"github.com/steindvart/ai-for-developers-project-386/backend/internal/booking"
	"github.com/steindvart/ai-for-developers-project-386/backend/internal/demo"
	"github.com/steindvart/ai-for-developers-project-386/backend/internal/httpapi"
	"github.com/steindvart/ai-for-developers-project-386/backend/internal/storage/sqlite"
)

func main() {
	if err := run(); err != nil {
		slog.Error("server stopped", "error", err)
		os.Exit(1)
	}
}

func run() error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	port := envOr("PORT", "8080")
	dbPath := envOr("DATABASE_PATH", "data/app.db")
	owner := booking.Owner{Name: envOr("OWNER_NAME", "Владелец календаря")}

	if err := os.MkdirAll(filepath.Dir(dbPath), 0o750); err != nil {
		return fmt.Errorf("create database directory: %w", err)
	}
	store, err := sqlite.Open(ctx, dbPath)
	if err != nil {
		return err
	}
	defer func() { _ = store.Close() }()

	svc := booking.NewService(store, booking.SystemClock{}, owner)
	if os.Getenv("SEED_DEMO") == "true" {
		if err := demo.Seed(ctx, svc); err != nil {
			return fmt.Errorf("seed demo data: %w", err)
		}
	}

	static, err := staticFS(os.Getenv("STATIC_DIR"))
	if err != nil {
		return err
	}
	handler, err := httpapi.NewHandler(svc, static)
	if err != nil {
		return err
	}

	srv := &http.Server{
		Addr:              net.JoinHostPort("", port),
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
	}

	errCh := make(chan error, 1)
	go func() {
		slog.Info("listening", "addr", srv.Addr, "database", dbPath, "static", os.Getenv("STATIC_DIR"))
		errCh <- srv.ListenAndServe()
	}()

	select {
	case err := <-errCh:
		return fmt.Errorf("listen: %w", err)
	case <-ctx.Done():
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return fmt.Errorf("shutdown: %w", err)
	}
	return nil
}

// staticFS opens the frontend build in dir. An empty dir serves the API only.
func staticFS(dir string) (fs.FS, error) {
	if dir == "" {
		return nil, nil
	}
	static := os.DirFS(dir)
	if _, err := fs.Stat(static, "index.html"); err != nil {
		return nil, fmt.Errorf("STATIC_DIR %s has no index.html: %w", dir, err)
	}
	return static, nil
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
