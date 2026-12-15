package demo_test

import (
	"context"
	"path/filepath"
	"testing"
	"time"

	"github.com/steindvart/ai-for-developers-project-386/backend/internal/booking"
	"github.com/steindvart/ai-for-developers-project-386/backend/internal/demo"
	"github.com/steindvart/ai-for-developers-project-386/backend/internal/storage/sqlite"
)

// fixedClock always answers the same moment.
type fixedClock time.Time

func (c fixedClock) Now() time.Time { return time.Time(c) }

// newService builds the service over a fresh SQLite file with the clock at now.
func newService(t *testing.T, now time.Time) *booking.Service {
	t.Helper()
	store, err := sqlite.Open(context.Background(), filepath.Join(t.TempDir(), "demo.db"))
	if err != nil {
		t.Fatalf("open store: %v", err)
	}
	t.Cleanup(func() { _ = store.Close() })
	return booking.NewService(store, fixedClock(now), booking.Owner{Name: "Владелец календаря"})
}

func eventTypeIDs(t *testing.T, svc *booking.Service) []string {
	t.Helper()
	eventTypes, err := svc.ListEventTypes(context.Background())
	if err != nil {
		t.Fatalf("list event types: %v", err)
	}
	ids := make([]string, 0, len(eventTypes))
	for _, et := range eventTypes {
		ids = append(ids, et.ID)
	}
	return ids
}

func upcoming(t *testing.T, svc *booking.Service) []booking.Booking {
	t.Helper()
	bookings, err := svc.UpcomingBookings(context.Background())
	if err != nil {
		t.Fatalf("list upcoming bookings: %v", err)
	}
	return bookings
}

func seed(t *testing.T, svc *booking.Service) {
	t.Helper()
	if err := demo.Seed(context.Background(), svc); err != nil {
		t.Fatalf("seed: %v", err)
	}
}

func TestSeedFillsAnEmptyCalendar(t *testing.T) {
	// Monday, 14 December 2026, 12:05 in Moscow.
	svc := newService(t, time.Date(2026, time.December, 14, 9, 5, 0, 0, time.UTC))

	seed(t, svc)

	want := []string{"intro", "code-review", "consultation"} // ordered by title
	if got := eventTypeIDs(t, svc); !equal(got, want) {
		t.Fatalf("event types = %v, want %v", got, want)
	}
	bookings := upcoming(t, svc)
	if len(bookings) != 1 {
		t.Fatalf("upcoming bookings = %d, want 1", len(bookings))
	}
	// A consultation on Tuesday, 15 December, 11:00–12:00 in Moscow.
	b := bookings[0]
	wantStart := time.Date(2026, time.December, 15, 8, 0, 0, 0, time.UTC)
	if b.EventTypeID != "consultation" || !b.Start.Equal(wantStart) || !b.End.Equal(wantStart.Add(time.Hour)) {
		t.Fatalf("booking = %s %s–%s, want consultation %s–%s", b.EventTypeID, b.Start, b.End, wantStart, wantStart.Add(time.Hour))
	}
}

func TestSeedOnFridayBooksNextMonday(t *testing.T) {
	// Friday, 18 December 2026, 12:05 in Moscow.
	svc := newService(t, time.Date(2026, time.December, 18, 9, 5, 0, 0, time.UTC))

	seed(t, svc)

	bookings := upcoming(t, svc)
	wantStart := time.Date(2026, time.December, 21, 8, 0, 0, 0, time.UTC)
	if len(bookings) != 1 || !bookings[0].Start.Equal(wantStart) {
		t.Fatalf("bookings = %+v, want one starting %s", bookings, wantStart)
	}
}

func TestSeedLeavesAnExistingCalendarAlone(t *testing.T) {
	svc := newService(t, time.Date(2026, time.December, 14, 9, 5, 0, 0, time.UTC))
	_, err := svc.CreateEventType(context.Background(), booking.EventType{
		ID: "mentoring", Title: "Менторинг", Description: "Разбор карьерных вопросов", Duration: time.Hour,
	})
	if err != nil {
		t.Fatalf("create event type: %v", err)
	}

	seed(t, svc)
	seed(t, svc)

	if got := eventTypeIDs(t, svc); !equal(got, []string{"mentoring"}) {
		t.Fatalf("event types = %v, want only the owner's mentoring", got)
	}
	if got := upcoming(t, svc); len(got) != 0 {
		t.Fatalf("upcoming bookings = %d, want none", len(got))
	}
}

func equal(a, b []string) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}
