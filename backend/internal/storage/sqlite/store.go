// Package sqlite stores the booking domain in a SQLite file.
package sqlite

import (
	"context"
	"database/sql"
	"embed"
	"errors"
	"fmt"
	"io/fs"
	"net/url"
	"time"

	"github.com/pressly/goose/v3"
	_ "modernc.org/sqlite" // registers the "sqlite" database/sql driver

	"github.com/steindvart/ai-for-developers-project-386/backend/internal/booking"
)

//go:embed migrations/*.sql
var migrations embed.FS

// Store implements booking.Store on SQLite.
type Store struct {
	db *sql.DB
}

var _ booking.Store = (*Store)(nil)

// Open opens or creates the database file at path and applies pending migrations.
func Open(ctx context.Context, path string) (*Store, error) {
	dsn := (&url.URL{
		Scheme: "file",
		Opaque: path,
		RawQuery: url.Values{"_pragma": {
			"busy_timeout(5000)",
			"journal_mode(WAL)",
			"foreign_keys(ON)",
		}}.Encode(),
	}).String()
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, fmt.Errorf("open database %s: %w", path, err)
	}

	if err := migrate(ctx, db); err != nil {
		_ = db.Close()
		return nil, err
	}
	return &Store{db: db}, nil
}

func migrate(ctx context.Context, db *sql.DB) error {
	dir, err := fs.Sub(migrations, "migrations")
	if err != nil {
		return fmt.Errorf("migrations directory: %w", err)
	}
	provider, err := goose.NewProvider(goose.DialectSQLite3, db, dir, goose.WithDisableGlobalRegistry(true))
	if err != nil {
		return fmt.Errorf("load migrations: %w", err)
	}
	if _, err := provider.Up(ctx); err != nil {
		return fmt.Errorf("apply migrations: %w", err)
	}
	return nil
}

// Close closes the database.
func (s *Store) Close() error {
	if err := s.db.Close(); err != nil {
		return fmt.Errorf("close database: %w", err)
	}
	return nil
}

// CreateEventType stores a new event type or returns booking.ErrEventTypeExists.
func (s *Store) CreateEventType(ctx context.Context, et booking.EventType) error {
	res, err := s.db.ExecContext(ctx,
		`INSERT INTO event_types (id, title, description, duration_minutes) VALUES (?, ?, ?, ?)
		 ON CONFLICT (id) DO NOTHING`,
		et.ID, et.Title, et.Description, int64(et.Duration/time.Minute))
	if err != nil {
		return fmt.Errorf("insert event type %s: %w", et.ID, err)
	}
	inserted, err := res.RowsAffected()
	if err != nil {
		return fmt.Errorf("insert event type %s: %w", et.ID, err)
	}
	if inserted == 0 {
		return fmt.Errorf("event type %s: %w", et.ID, booking.ErrEventTypeExists)
	}
	return nil
}

// ListEventTypes returns every event type ordered by title.
func (s *Store) ListEventTypes(ctx context.Context) ([]booking.EventType, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT id, title, description, duration_minutes FROM event_types ORDER BY title, id`)
	if err != nil {
		return nil, fmt.Errorf("query event types: %w", err)
	}
	defer func() { _ = rows.Close() }()

	eventTypes := []booking.EventType{}
	for rows.Next() {
		et, err := scanEventType(rows)
		if err != nil {
			return nil, err
		}
		eventTypes = append(eventTypes, et)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("read event types: %w", err)
	}
	return eventTypes, nil
}

// EventType returns the event type with the id or booking.ErrEventTypeNotFound.
func (s *Store) EventType(ctx context.Context, id string) (booking.EventType, error) {
	row := s.db.QueryRowContext(ctx,
		`SELECT id, title, description, duration_minutes FROM event_types WHERE id = ?`, id)
	et, err := scanEventType(row)
	if errors.Is(err, sql.ErrNoRows) {
		return booking.EventType{}, fmt.Errorf("event type %s: %w", id, booking.ErrEventTypeNotFound)
	}
	return et, err
}

func scanEventType(row interface{ Scan(dest ...any) error }) (booking.EventType, error) {
	var (
		et      booking.EventType
		minutes int64
	)
	if err := row.Scan(&et.ID, &et.Title, &et.Description, &minutes); err != nil {
		return booking.EventType{}, fmt.Errorf("scan event type: %w", err)
	}
	et.Duration = time.Duration(minutes) * time.Minute
	return et, nil
}
