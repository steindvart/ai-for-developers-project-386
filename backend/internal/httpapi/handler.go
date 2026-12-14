// Package httpapi exposes the booking service over HTTP. The server code in
// api.gen.go is generated from api/openapi.yaml by `mise run gen`.
package httpapi

import (
	"context"
	"fmt"
	"io/fs"
	"net/http"
	"time"

	"github.com/getkin/kin-openapi/openapi3filter"
	nethttpmiddleware "github.com/oapi-codegen/nethttp-middleware"
	openapitypes "github.com/oapi-codegen/runtime/types"

	"github.com/steindvart/ai-for-developers-project-386/backend/internal/booking"
)

// NewHandler builds the root HTTP handler of the application. Every request
// under /api is validated against the OpenAPI document before it reaches the
// handlers. Other paths serve the frontend build from static; a nil static
// leaves them unanswered.
func NewHandler(svc *booking.Service, static fs.FS) (http.Handler, error) {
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
	if static != nil {
		mux.Handle("/", spaHandler(static))
	}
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

func (s *server) GetOwner(context.Context, GetOwnerRequestObject) (GetOwnerResponseObject, error) {
	workingDays := make([]Weekday, 0, len(booking.WorkingDays))
	for _, d := range booking.WorkingDays {
		workingDays = append(workingDays, weekdayToAPI(d))
	}
	return GetOwner200JSONResponse{
		Name:        s.svc.Owner().Name,
		TimeZone:    booking.OwnerTimeZone.String(),
		WorkingDays: workingDays,
		WorkingHours: WorkingHours{
			Start: timeOfDay(booking.WorkingHoursStart),
			End:   timeOfDay(booking.WorkingHoursEnd),
		},
		SlotStepMinutes:             int32(booking.SlotStep / time.Minute),
		MinEventTypeDurationMinutes: int32(booking.MinEventTypeDuration / time.Minute),
		MaxEventTypeDurationMinutes: int32(booking.MaxEventTypeDuration / time.Minute),
		BookingWindowDays:           booking.BookingWindowDays,
	}, nil
}

func (s *server) ListEventTypeSlots(ctx context.Context, req ListEventTypeSlotsRequestObject) (ListEventTypeSlotsResponseObject, error) {
	windowSlots, err := s.svc.Slots(ctx, req.Id)
	if err != nil {
		return nil, err
	}
	slots := make([]Slot, 0, len(windowSlots.Slots))
	for _, slot := range windowSlots.Slots {
		slots = append(slots, Slot{StartAt: slot.Start.UTC(), EndAt: slot.End.UTC()})
	}
	return ListEventTypeSlots200JSONResponse{
		TimeZone:    booking.OwnerTimeZone.String(),
		WindowStart: windowSlots.Window.Start.UTC(),
		WindowEnd:   windowSlots.Window.End.UTC(),
		Slots:       slots,
	}, nil
}

func (s *server) CreateBooking(ctx context.Context, req CreateBookingRequestObject) (CreateBookingResponseObject, error) {
	b, err := s.svc.Book(ctx, booking.NewBooking{
		EventTypeID: req.Body.EventTypeId,
		Start:       req.Body.StartAt,
		GuestName:   req.Body.GuestName,
		GuestEmail:  string(req.Body.GuestEmail),
	})
	if err != nil {
		return nil, err
	}
	return CreateBooking201JSONResponse(bookingToAPI(b)), nil
}

func (s *server) ListBookings(ctx context.Context, _ ListBookingsRequestObject) (ListBookingsResponseObject, error) {
	bookings, err := s.svc.UpcomingBookings(ctx)
	if err != nil {
		return nil, err
	}
	resp := make(ListBookings200JSONResponse, 0, len(bookings))
	for _, b := range bookings {
		resp = append(resp, bookingToAPI(b))
	}
	return resp, nil
}

func bookingToAPI(b booking.Booking) Booking {
	return Booking{
		Id:             b.ID,
		EventTypeId:    b.EventTypeID,
		EventTypeTitle: b.EventTypeTitle,
		StartAt:        b.Start.UTC(),
		EndAt:          b.End.UTC(),
		GuestName:      b.GuestName,
		GuestEmail:     openapitypes.Email(b.GuestEmail),
		CreatedAt:      b.CreatedAt.UTC(),
	}
}

func eventTypeToAPI(et booking.EventType) EventType {
	return EventType{
		Id:              et.ID,
		Title:           et.Title,
		Description:     et.Description,
		DurationMinutes: int32(et.Duration.Minutes()),
	}
}

var weekdays = map[time.Weekday]Weekday{
	time.Monday:    WeekdayMonday,
	time.Tuesday:   WeekdayTuesday,
	time.Wednesday: WeekdayWednesday,
	time.Thursday:  WeekdayThursday,
	time.Friday:    WeekdayFriday,
	time.Saturday:  WeekdaySaturday,
	time.Sunday:    WeekdaySunday,
}

func weekdayToAPI(d time.Weekday) Weekday {
	return weekdays[d]
}

// timeOfDay formats a duration since midnight as HH:MM.
func timeOfDay(d time.Duration) string {
	return fmt.Sprintf("%02d:%02d", int(d.Hours()), int(d.Minutes())%60)
}
