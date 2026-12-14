package httpapi

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strings"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/getkin/kin-openapi/openapi3filter"
	"github.com/getkin/kin-openapi/routers"

	"github.com/steindvart/ai-for-developers-project-386/backend/internal/booking"
)

// errInvalidRequest marks requests the generated code could not bind.
var errInvalidRequest = errors.New("invalid request")

// problemFor maps an error to the Problem the client receives. It is the only
// place that knows how domain and validation errors look on the wire.
func problemFor(err error) Problem {
	switch {
	case isValidationError(err):
		p := problem(http.StatusBadRequest, "validation_error", "Request does not match the API contract",
			"One or more values are invalid.")
		if fields := fieldErrors(err); len(fields) > 0 {
			p.FieldErrors = &fields
		}
		return p
	case errors.Is(err, booking.ErrInvalidEventType):
		p := problem(http.StatusBadRequest, "validation_error", "Event type breaks the event type rules",
			"One or more values are invalid.")
		var invalid *booking.InvalidEventTypeError
		if errors.As(err, &invalid) {
			fields := make([]FieldError, 0, len(invalid.Fields))
			for _, f := range invalid.Fields {
				fields = append(fields, FieldError{Field: eventTypeFieldToAPI(f.Field), Message: f.Reason})
			}
			p.FieldErrors = &fields
		}
		return p
	case errors.Is(err, routers.ErrPathNotFound):
		return problem(http.StatusNotFound, "not_found", "Not found", "No API endpoint matches this path.")
	case errors.Is(err, routers.ErrMethodNotAllowed):
		return problem(http.StatusMethodNotAllowed, "method_not_allowed", "Method not allowed",
			"The endpoint does not support this HTTP method.")
	case errors.Is(err, booking.ErrEventTypeNotFound):
		return problem(http.StatusNotFound, "event_type_not_found", "Event type not found",
			"No event type has this id.")
	case errors.Is(err, booking.ErrEventTypeExists):
		p := problem(http.StatusConflict, "event_type_exists", "Event type already exists",
			"Another event type already has this id.")
		p.FieldErrors = &[]FieldError{{Field: "id", Message: "id is already taken"}}
		return p
	case errors.Is(err, booking.ErrSlotUnavailable):
		return problem(http.StatusUnprocessableEntity, "slot_unavailable", "Slot unavailable",
			"The start is not a slot start by the schedule rules.")
	case errors.Is(err, booking.ErrSlotTaken):
		return problem(http.StatusConflict, "slot_taken", "Slot taken",
			"The time overlaps another booking.")
	default:
		return problem(http.StatusInternalServerError, "internal_error", "Internal server error",
			"The server failed to process the request.")
	}
}

// eventTypeFieldToAPI names a field of the domain EventType as the API does.
func eventTypeFieldToAPI(f booking.EventTypeField) string {
	switch f {
	case booking.EventTypeDuration:
		return "durationMinutes"
	default:
		return string(f)
	}
}

func problem(status int32, code, title, detail string) Problem {
	return Problem{Status: status, Code: code, Title: title, Detail: detail}
}

func writeError(w http.ResponseWriter, r *http.Request, err error) {
	p := problemFor(err)
	if p.Status == http.StatusInternalServerError {
		slog.ErrorContext(r.Context(), "request failed", "method", r.Method, "path", r.URL.Path, "error", err)
	}
	w.Header().Set("Content-Type", "application/problem+json")
	w.WriteHeader(int(p.Status))
	if err := json.NewEncoder(w).Encode(p); err != nil {
		slog.ErrorContext(r.Context(), "write problem", "error", err)
	}
}

func isValidationError(err error) bool {
	var (
		multi  openapi3.MultiError
		reqErr *openapi3filter.RequestError
	)
	return errors.Is(err, errInvalidRequest) || errors.As(err, &multi) || errors.As(err, &reqErr)
}

// fieldErrors lists the invalid fields named in a request validation error.
func fieldErrors(err error) []FieldError {
	var out []FieldError
	var walk func(err error, field string)
	walk = func(err error, field string) {
		// A type switch, not errors.As: MultiError.As matches its first inner
		// error, which would hide the others.
		switch e := err.(type) { //nolint:errorlint // walks the error tree itself
		case openapi3.MultiError:
			for _, inner := range e {
				walk(inner, field)
			}
		case *openapi3filter.RequestError:
			if e.Parameter != nil {
				field = e.Parameter.Name
			}
			if e.Err != nil {
				walk(e.Err, field)
			} else if field != "" {
				out = append(out, FieldError{Field: field, Message: e.Reason})
			}
		case *openapi3.SchemaError:
			path := strings.Join(append([]string{field}, e.JSONPointer()...), ".")
			if path = strings.Trim(path, "."); path != "" {
				out = append(out, FieldError{Field: path, Message: e.Reason})
			}
		case interface{ Unwrap() []error }:
			for _, inner := range e.Unwrap() {
				walk(inner, field)
			}
		case interface{ Unwrap() error }:
			walk(e.Unwrap(), field)
		}
	}
	walk(err, "")
	return out
}
