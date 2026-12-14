package httpapi_test

import (
	"net/http"
	"testing"

	"github.com/google/go-cmp/cmp"

	"github.com/steindvart/ai-for-developers-project-386/backend/internal/httpapi"
)

func TestGetOwner(t *testing.T) {
	api := newTestAPI(t)

	got := decode[httpapi.Owner](api.get("/api/owner").requireStatus(http.StatusOK))

	want := httpapi.Owner{
		Name:                        testOwnerName,
		TimeZone:                    "Europe/Moscow",
		WorkingDays:                 []httpapi.Weekday{"monday", "tuesday", "wednesday", "thursday", "friday"},
		WorkingHours:                httpapi.WorkingHours{Start: "09:00", End: "18:00"},
		SlotStepMinutes:             15,
		MinEventTypeDurationMinutes: 15,
		MaxEventTypeDurationMinutes: 240,
		BookingWindowDays:           14,
	}
	if diff := cmp.Diff(want, got); diff != "" {
		t.Errorf("owner (-want +got):\n%s", diff)
	}
}
