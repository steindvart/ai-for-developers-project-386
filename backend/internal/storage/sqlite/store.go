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
	"strings"
	"time"

	"github.com/pressly/goose/v3"
	moderncsqlite "modernc.org/sqlite" // also registers the "sqlite" database/sql driver
	sqlite3 "modernc.org/sqlite/lib"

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

// CreateBooking stores a booking or returns booking.ErrSlotTaken when it
// overlaps a stored booking.
func (s *Store) CreateBooking(ctx context.Context, b booking.Booking) error {
	_, err := s.db.ExecContext(ctx,
		`INSERT INTO bookings (id, event_type_id, start_at, end_at, guest_name, guest_email, created_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?)`,
		b.ID, b.EventTypeID, b.Start.Unix(), b.End.Unix(), b.GuestName, b.GuestEmail, b.CreatedAt.Unix())
	if isOverlapAbort(err) {
		return fmt.Errorf("insert booking %s: %w", b.ID, booking.ErrSlotTaken)
	}
	if err != nil {
		return fmt.Errorf("insert booking %s: %w", b.ID, err)
	}
	return nil
}

// overlapTrigger is the trigger of migration 00003 that aborts an insert
// overlapping a stored booking; its name starts the abort message.
const overlapTrigger = "bookings_no_overlap"

func isOverlapAbort(err error) bool {
	var sqliteErr *moderncsqlite.Error
	return errors.As(err, &sqliteErr) &&
		sqliteErr.Code()&0xff == sqlite3.SQLITE_CONSTRAINT &&
		strings.Contains(sqliteErr.Error(), overlapTrigger)
}

// BookingsOverlapping returns the bookings of every event type that overlap
// the half-open interval, ordered by start.
func (s *Store) BookingsOverlapping(ctx context.Context, interval booking.Interval) ([]booking.Booking, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT `+bookingColumns+` FROM bookings b JOIN event_types et ON et.id = b.event_type_id
		 WHERE b.start_at < ? AND b.end_at > ? ORDER BY b.start_at, b.id`,
		interval.End.Unix(), interval.Start.Unix())
	if err != nil {
		return nil, fmt.Errorf("query bookings: %w", err)
	}
	return scanBookings(rows)
}

// BookingsEndingAfter returns the bookings of every event type that end later
// than the moment, ordered by start.
func (s *Store) BookingsEndingAfter(ctx context.Context, moment time.Time) ([]booking.Booking, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT `+bookingColumns+` FROM bookings b JOIN event_types et ON et.id = b.event_type_id
		 WHERE b.end_at > ? ORDER BY b.start_at, b.id`,
		moment.Unix())
	if err != nil {
		return nil, fmt.Errorf("query upcoming bookings: %w", err)
	}
	return scanBookings(rows)
}

// bookingColumns are the columns scanBookings reads, from bookings joined
// with event_types as b and et.
const bookingColumns = `b.id, b.event_type_id, et.title, b.start_at, b.end_at, b.guest_name, b.guest_email, b.created_at`

// scanBookings reads every row of bookingColumns and closes rows.
func scanBookings(rows *sql.Rows) ([]booking.Booking, error) {
	defer func() { _ = rows.Close() }()
	bookings := []booking.Booking{}
	for rows.Next() {
		var (
			b                         booking.Booking
			startAt, endAt, createdAt int64
		)
		if err := rows.Scan(&b.ID, &b.EventTypeID, &b.EventTypeTitle, &startAt, &endAt,
			&b.GuestName, &b.GuestEmail, &createdAt); err != nil {
			return nil, fmt.Errorf("scan booking: %w", err)
		}
		b.Start, b.End, b.CreatedAt = time.Unix(startAt, 0).UTC(), time.Unix(endAt, 0).UTC(), time.Unix(createdAt, 0).UTC()
		bookings = append(bookings, b)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("read bookings: %w", err)
	}
	return bookings, nil
}
