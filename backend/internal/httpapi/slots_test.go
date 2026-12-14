package httpapi_test

import (
	"net/http"
	"testing"
	"time"

	"github.com/google/go-cmp/cmp"

	"github.com/steindvart/ai-for-developers-project-386/backend/internal/booking"
	"github.com/steindvart/ai-for-developers-project-386/backend/internal/httpapi"
)

// utc parses an RFC 3339 instant.
func utc(t *testing.T, value string) time.Time {
	t.Helper()
	parsed, err := time.Parse(time.RFC3339, value)
	if err != nil {
		t.Fatalf("parse %q: %v", value, err)
	}
	return parsed
}

func TestListEventTypeSlots(t *testing.T) {
	api := newTestAPI(t)
	api.seedEventTypes(
		booking.EventType{ID: "intro", Title: "Знакомство", Description: "Короткий созвон", Duration: 30 * time.Minute},
		booking.EventType{ID: "consultation", Title: "Консультация", Description: "Разбор задачи", Duration: 60 * time.Minute},
	)
	// 13:00–14:00 in Moscow today, booked for another event type.
	api.seedBookings(booking.Booking{
		ID:          "b1",
		EventTypeID: "consultation",
		Start:       utc(t, "2026-12-14T10:00:00Z"),
		End:         utc(t, "2026-12-14T11:00:00Z"),
		GuestName:   "Анна",
		GuestEmail:  "anna@example.com",
		CreatedAt:   utc(t, "2026-12-10T08:00:00Z"),
	})

	got := decode[httpapi.EventTypeSlots](api.get("/api/event-types/intro/slots").requireStatus(http.StatusOK))

	if got.TimeZone != "Europe/Moscow" {
		t.Errorf("timeZone = %q, want Europe/Moscow", got.TimeZone)
	}
	// Midnight in Moscow today and 14 days later.
	if want := utc(t, "2026-12-13T21:00:00Z"); !got.WindowStart.Equal(want) {
		t.Errorf("windowStart = %s, want %s", got.WindowStart, want)
	}
	if want := utc(t, "2026-12-27T21:00:00Z"); !got.WindowEnd.Equal(want) {
		t.Errorf("windowEnd = %s, want %s", got.WindowEnd, want)
	}
	// Today from 12:15 in Moscow, skipping the booking; then 35 slots on each
	// of the nine remaining working days.
	if len(got.Slots) != 17+9*35 {
		t.Fatalf("got %d slots, want %d", len(got.Slots), 17+9*35)
	}
	wantFirst := []httpapi.Slot{
		{StartAt: utc(t, "2026-12-14T09:15:00Z"), EndAt: utc(t, "2026-12-14T09:45:00Z")},
		{StartAt: utc(t, "2026-12-14T09:30:00Z"), EndAt: utc(t, "2026-12-14T10:00:00Z")},
		{StartAt: utc(t, "2026-12-14T11:00:00Z"), EndAt: utc(t, "2026-12-14T11:30:00Z")},
	}
	if diff := cmp.Diff(wantFirst, got.Slots[:3]); diff != "" {
		t.Errorf("first slots (-want +got):\n%s", diff)
	}
	wantLast := httpapi.Slot{StartAt: utc(t, "2026-12-25T14:30:00Z"), EndAt: utc(t, "2026-12-25T15:00:00Z")}
	if diff := cmp.Diff(wantLast, got.Slots[len(got.Slots)-1]); diff != "" {
		t.Errorf("last slot (-want +got):\n%s", diff)
	}
}

func TestListEventTypeSlotsIgnoresBookingsOutsideTheWindow(t *testing.T) {
	api := newTestAPI(t)
	api.seedEventTypes(booking.EventType{ID: "intro", Title: "Знакомство", Description: "Короткий созвон", Duration: 30 * time.Minute})
	api.seedBookings(
		// Yesterday, and the first working day after the window, all day long.
		booking.Booking{
			ID: "past", EventTypeID: "intro",
			Start: utc(t, "2026-12-11T06:00:00Z"), End: utc(t, "2026-12-11T15:00:00Z"),
			GuestName: "Анна", GuestEmail: "anna@example.com", CreatedAt: utc(t, "2026-12-01T08:00:00Z"),
		},
		booking.Booking{
			ID: "later", EventTypeID: "intro",
			Start: utc(t, "2026-12-28T06:00:00Z"), End: utc(t, "2026-12-28T15:00:00Z"),
			GuestName: "Борис", GuestEmail: "boris@example.com", CreatedAt: utc(t, "2026-12-01T08:00:00Z"),
		},
	)

	got := decode[httpapi.EventTypeSlots](api.get("/api/event-types/intro/slots").requireStatus(http.StatusOK))

	// Today from 12:15 in Moscow up to 17:30, then nine full working days.
	if want := 22 + 9*35; len(got.Slots) != want {
		t.Errorf("got %d slots, want %d", len(got.Slots), want)
	}
}

func TestListEventTypeSlotsOfUnknownEventType(t *testing.T) {
	api := newTestAPI(t)

	for _, id := range []string{"missing", "Not_A_Slug", "a"} {
		t.Run(id, func(t *testing.T) {
			got := decode[httpapi.Problem](api.get("/api/event-types/" + id + "/slots").requireStatus(http.StatusNotFound))

			if got.Code != "event_type_not_found" {
				t.Errorf("code = %q, want event_type_not_found", got.Code)
			}
		})
	}
}
