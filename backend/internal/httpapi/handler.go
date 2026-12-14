// Package httpapi exposes the booking service over HTTP. The server code in
// api.gen.go is generated from api/openapi.yaml by `mise run gen`.
package httpapi

import (
	"context"
	"fmt"
	"net/http"
	"time"

	"github.com/getkin/kin-openapi/openapi3filter"
	nethttpmiddleware "github.com/oapi-codegen/nethttp-middleware"

	"github.com/steindvart/ai-for-developers-project-386/backend/internal/booking"
)

// NewHandler builds the root HTTP handler of the application. Every request
// under /api is validated against the OpenAPI document before it reaches the
// handlers.
func NewHandler(svc *booking.Service) (http.Handler, error) {
	spec, err := GetSpec()
	if err != nil {
		return nil, fmt.Errorf("load OpenAPI document: %w", err)
	}

	validate := nethttpmiddleware.OapiRequestValidatorWithOptions(spec, &nethttpmiddleware.Options{
		Options: openapi3filter.Options{MultiError: true},
		ErrorHandlerWithOpts: func(_ context.Context, err error, w http.ResponseWriter, r *http.Request, _ nethttpmiddleware.ErrorHandlerOpts) {
			writeError(w, r, err)
		},
	})
	strict := NewStrictHandlerWithOptions(&server{svc: svc}, nil, StrictHTTPServerOptions{
		RequestErrorHandlerFunc: func(w http.ResponseWriter, r *http.Request, err error) {
			writeError(w, r, fmt.Errorf("%w: %w", errInvalidRequest, err))
		},
		ResponseErrorHandlerFunc: writeError,
	})

	mux := http.NewServeMux()
	mux.Handle("/api/", validate(HandlerFromMux(strict, http.NewServeMux())))
	return mux, nil
}

// server implements the generated StrictServerInterface on top of the domain.
type server struct {
	svc *booking.Service
}

var _ StrictServerInterface = (*server)(nil)

func (s *server) GetHealth(context.Context, GetHealthRequestObject) (GetHealthResponseObject, error) {
	return GetHealth200JSONResponse{Status: HealthStatusOk}, nil
}

func (s *server) ListEventTypes(ctx context.Context, _ ListEventTypesRequestObject) (ListEventTypesResponseObject, error) {
	eventTypes, err := s.svc.ListEventTypes(ctx)
	if err != nil {
		return nil, err
	}
	resp := make(ListEventTypes200JSONResponse, 0, len(eventTypes))
	for _, et := range eventTypes {
		resp = append(resp, eventTypeToAPI(et))
	}
	return resp, nil
}

func (s *server) CreateEventType(ctx context.Context, req CreateEventTypeRequestObject) (CreateEventTypeResponseObject, error) {
	et, err := s.svc.CreateEventType(ctx, booking.EventType{
		ID:          req.Body.Id,
		Title:       req.Body.Title,
		Description: req.Body.Description,
		Duration:    time.Duration(req.Body.DurationMinutes) * time.Minute,
	})
	if err != nil {
		return nil, err
	}
	return CreateEventType201JSONResponse(eventTypeToAPI(et)), nil
}

func (s *server) GetEventType(ctx context.Context, req GetEventTypeRequestObject) (GetEventTypeResponseObject, error) {
	et, err := s.svc.EventType(ctx, req.Id)
	if err != nil {
		return nil, err
	}
	return GetEventType200JSONResponse(eventTypeToAPI(et)), nil
}

func eventTypeToAPI(et booking.EventType) EventType {
	return EventType{
		Id:              et.ID,
		Title:           et.Title,
		Description:     et.Description,
		DurationMinutes: int32(et.Duration.Minutes()),
	}
}
