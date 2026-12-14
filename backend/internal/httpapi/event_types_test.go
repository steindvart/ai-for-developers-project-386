package httpapi_test

import (
	"net/http"
	"testing"
	"time"

	"github.com/google/go-cmp/cmp"

	"github.com/steindvart/ai-for-developers-project-386/backend/internal/booking"
	"github.com/steindvart/ai-for-developers-project-386/backend/internal/httpapi"
)

func TestListEventTypes(t *testing.T) {
	tests := []struct {
		name   string
		stored []booking.EventType
		want   []httpapi.EventType
	}{
		{
			name: "no event types yet",
			want: []httpapi.EventType{},
		},
		{
			name: "ordered by title",
			stored: []booking.EventType{
				{ID: "consultation", Title: "Консультация", Description: "Разбор задачи", Duration: 60 * time.Minute},
				{ID: "intro", Title: "Знакомство", Description: "Короткий созвон", Duration: 15 * time.Minute},
			},
			want: []httpapi.EventType{
				{Id: "intro", Title: "Знакомство", Description: "Короткий созвон", DurationMinutes: 15},
				{Id: "consultation", Title: "Консультация", Description: "Разбор задачи", DurationMinutes: 60},
			},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			api := newTestAPI(t)
			api.seedEventTypes(tt.stored...)

			got := decode[[]httpapi.EventType](api.get("/api/event-types").requireStatus(http.StatusOK))

			if diff := cmp.Diff(tt.want, got); diff != "" {
				t.Errorf("event types (-want +got):\n%s", diff)
			}
		})
	}
}

func TestGetEventType(t *testing.T) {
	api := newTestAPI(t)
	api.seedEventTypes(booking.EventType{ID: "intro", Title: "Знакомство", Description: "Короткий созвон", Duration: 30 * time.Minute})

	t.Run("existing", func(t *testing.T) {
		got := decode[httpapi.EventType](api.get("/api/event-types/intro").requireStatus(http.StatusOK))

		want := httpapi.EventType{Id: "intro", Title: "Знакомство", Description: "Короткий созвон", DurationMinutes: 30}
		if diff := cmp.Diff(want, got); diff != "" {
			t.Errorf("event type (-want +got):\n%s", diff)
		}
	})

	t.Run("unknown id", func(t *testing.T) {
		got := decode[httpapi.Problem](api.get("/api/event-types/missing").requireStatus(http.StatusNotFound))

		if got.Code != "event_type_not_found" {
			t.Errorf("code = %q, want event_type_not_found", got.Code)
		}
	})

	t.Run("id outside the contract", func(t *testing.T) {
		got := decode[httpapi.Problem](api.get("/api/event-types/Not_A_Slug").requireStatus(http.StatusBadRequest))

		if got.Code != "validation_error" {
			t.Errorf("code = %q, want validation_error", got.Code)
		}
		if got.FieldErrors == nil || len(*got.FieldErrors) != 1 || (*got.FieldErrors)[0].Field != "id" {
			t.Errorf("fieldErrors = %+v, want one error for field id", got.FieldErrors)
		}
	})
}
