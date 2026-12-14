package httpapi_test

import (
	"fmt"
	"net/http"
	"strings"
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

// createEventType sends POST /api/event-types with body as JSON.
func (a *testAPI) createEventType(body any) *apiResponse {
	a.t.Helper()
	return a.send(http.MethodPost, "/api/event-types", body)
}

// validEventType is a create request that passes every rule; cases change one field.
func validEventType() map[string]any {
	return map[string]any{
		"id":              "intro",
		"title":           "Знакомство",
		"description":     "Короткий созвон",
		"durationMinutes": 30,
	}
}

func TestCreateEventType(t *testing.T) {
	api := newTestAPI(t)

	got := decode[httpapi.EventType](api.createEventType(validEventType()).requireStatus(http.StatusCreated))

	want := httpapi.EventType{Id: "intro", Title: "Знакомство", Description: "Короткий созвон", DurationMinutes: 30}
	if diff := cmp.Diff(want, got); diff != "" {
		t.Errorf("created event type (-want +got):\n%s", diff)
	}
	listed := decode[[]httpapi.EventType](api.get("/api/event-types").requireStatus(http.StatusOK))
	if diff := cmp.Diff([]httpapi.EventType{want}, listed); diff != "" {
		t.Errorf("event types after create (-want +got):\n%s", diff)
	}
}

func TestCreateEventTypeAcceptsDurationBounds(t *testing.T) {
	for _, minutes := range []int{15, 240} {
		t.Run(fmt.Sprintf("%d minutes", minutes), func(t *testing.T) {
			api := newTestAPI(t)
			body := validEventType()
			body["durationMinutes"] = minutes

			got := decode[httpapi.EventType](api.createEventType(body).requireStatus(http.StatusCreated))

			if got.DurationMinutes != int32(minutes) {
				t.Errorf("durationMinutes = %d, want %d", got.DurationMinutes, minutes)
			}
		})
	}
}

func TestCreateEventTypeRejectsInvalidField(t *testing.T) {
	tests := []struct {
		name  string
		field string
		value any // nil removes the field from the request
	}{
		{name: "id with uppercase letters", field: "id", value: "Intro"},
		{name: "id with a trailing hyphen", field: "id", value: "intro-"},
		{name: "id shorter than 3", field: "id", value: "ab"},
		{name: "id longer than 50", field: "id", value: strings.Repeat("a", 51)},
		{name: "id missing", field: "id", value: nil},
		{name: "empty title", field: "title", value: ""},
		{name: "title longer than 100", field: "title", value: strings.Repeat("т", 101)},
		{name: "title missing", field: "title", value: nil},
		{name: "empty description", field: "description", value: ""},
		{name: "description longer than 1000", field: "description", value: strings.Repeat("о", 1001)},
		{name: "duration not a multiple of 15", field: "durationMinutes", value: 20},
		{name: "duration below 15", field: "durationMinutes", value: 0},
		{name: "duration above 240", field: "durationMinutes", value: 255},
		{name: "duration missing", field: "durationMinutes", value: nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			api := newTestAPI(t)
			body := validEventType()
			if tt.value == nil {
				delete(body, tt.field)
			} else {
				body[tt.field] = tt.value
			}

			got := decode[httpapi.Problem](api.createEventType(body).requireStatus(http.StatusBadRequest))

			if got.Code != "validation_error" {
				t.Errorf("code = %q, want validation_error", got.Code)
			}
			if got.FieldErrors == nil || len(*got.FieldErrors) != 1 || (*got.FieldErrors)[0].Field != tt.field {
				t.Errorf("fieldErrors = %+v, want one error for field %s", got.FieldErrors, tt.field)
			}
			listed := decode[[]httpapi.EventType](api.get("/api/event-types").requireStatus(http.StatusOK))
			if len(listed) != 0 {
				t.Errorf("event types after rejected create = %+v, want none", listed)
			}
		})
	}
}

func TestCreateEventTypeWithTakenID(t *testing.T) {
	api := newTestAPI(t)
	api.seedEventTypes(booking.EventType{ID: "intro", Title: "Знакомство", Description: "Короткий созвон", Duration: 15 * time.Minute})
	body := validEventType()
	body["title"] = "Другое знакомство"

	got := decode[httpapi.Problem](api.createEventType(body).requireStatus(http.StatusConflict))

	if got.Code != "event_type_exists" {
		t.Errorf("code = %q, want event_type_exists", got.Code)
	}
	if got.FieldErrors == nil || len(*got.FieldErrors) != 1 || (*got.FieldErrors)[0].Field != "id" {
		t.Errorf("fieldErrors = %+v, want one error for field id", got.FieldErrors)
	}
	stored := decode[httpapi.EventType](api.get("/api/event-types/intro").requireStatus(http.StatusOK))
	if stored.Title != "Знакомство" {
		t.Errorf("stored title = %q, want the original Знакомство", stored.Title)
	}
}
