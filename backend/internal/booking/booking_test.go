package booking_test

import (
	"context"
	"errors"
	"path/filepath"
	"testing"
	"time"

	"github.com/steindvart/ai-for-developers-project-386/backend/internal/booking"
	"github.com/steindvart/ai-for-developers-project-386/backend/internal/storage/sqlite"
)

// fixedClock always answers the same moment.
type fixedClock time.Time

func (c fixedClock) Now() time.Time { return time.Time(c) }

// newTestService builds the service over a fresh SQLite file.
func newTestService(t *testing.T) *booking.Service {
	t.Helper()
	store, err := sqlite.Open(context.Background(), filepath.Join(t.TempDir(), "test.db"))
	if err != nil {
		t.Fatalf("open store: %v", err)
	}
	t.Cleanup(func() { _ = store.Close() })
	now := time.Date(2026, time.December, 14, 9, 5, 0, 0, time.UTC)
	return booking.NewService(store, fixedClock(now), booking.Owner{Name: "Иван Калашников"})
}

func eventTypeLasting(d time.Duration) booking.EventType {
	return booking.EventType{ID: "intro", Title: "Знакомство", Description: "Короткий созвон", Duration: d}
}

func TestCreateEventTypeAcceptsDurationsOnTheSlotStep(t *testing.T) {
	for _, d := range []time.Duration{15 * time.Minute, 90 * time.Minute, 240 * time.Minute} {
		t.Run(d.String(), func(t *testing.T) {
			svc := newTestService(t)

			created, err := svc.CreateEventType(context.Background(), eventTypeLasting(d))
			if err != nil {
				t.Fatalf("create event type: %v", err)
			}

			if created.Duration != d {
				t.Errorf("duration = %s, want %s", created.Duration, d)
			}
		})
	}
}

func TestCreateEventTypeRejectsDurationOffTheRules(t *testing.T) {
	tests := []struct {
		name     string
		duration time.Duration
	}{
		{name: "zero", duration: 0},
		{name: "shorter than 15 minutes", duration: 10 * time.Minute},
		{name: "not a multiple of 15 minutes", duration: 20 * time.Minute},
		{name: "not whole minutes", duration: 15*time.Minute + time.Second},
		{name: "longer than 240 minutes", duration: 255 * time.Minute},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			svc := newTestService(t)

			_, err := svc.CreateEventType(context.Background(), eventTypeLasting(tt.duration))

			if !errors.Is(err, booking.ErrInvalidEventType) {
				t.Fatalf("error = %v, want ErrInvalidEventType", err)
			}
			var invalid *booking.InvalidEventTypeError
			if !errors.As(err, &invalid) {
				t.Fatalf("error = %v, want *InvalidEventTypeError", err)
			}
			if len(invalid.Fields) != 1 || invalid.Fields[0].Field != booking.EventTypeDuration {
				t.Errorf("invalid fields = %+v, want one for the duration", invalid.Fields)
			}
			stored, err := svc.ListEventTypes(context.Background())
			if err != nil {
				t.Fatalf("list event types: %v", err)
			}
			if len(stored) != 0 {
				t.Errorf("event types after rejected create = %+v, want none", stored)
			}
		})
	}
}
