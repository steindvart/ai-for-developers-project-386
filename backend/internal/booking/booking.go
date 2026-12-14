// Package booking is the domain of the call booking service: event types,
// schedule rules and the operations guests and the owner perform.
package booking

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"strings"
	"time"
)

// ErrEventTypeNotFound means no event type has the requested id.
var ErrEventTypeNotFound = errors.New("event type not found")

// ErrEventTypeExists means another event type already has the id.
var ErrEventTypeExists = errors.New("event type already exists")

// ErrInvalidEventType means an event type breaks the event type rules. The
// error that carries it is an *InvalidEventTypeError naming the fields.
var ErrInvalidEventType = errors.New("invalid event type")

// ErrSlotUnavailable means the start is not a slot start by the schedule
// rules: outside the booking window or working hours, off the slot step, or
// already started.
var ErrSlotUnavailable = errors.New("slot unavailable")

// ErrSlotTaken means the time overlaps a booking of any event type.
var ErrSlotTaken = errors.New("slot taken")

// EventType is a call template the owner offers to guests.
type EventType struct {
	ID          string
	Title       string
	Description string
	Duration    time.Duration
}

// EventTypeField names a field of EventType in an InvalidEventTypeError.
type EventTypeField string

// EventTypeDuration is the Duration field of EventType.
const EventTypeDuration EventTypeField = "duration"

// InvalidField is a field that breaks a rule, and the rule it breaks.
type InvalidField struct {
	Field  EventTypeField
	Reason string
}

// InvalidEventTypeError lists the fields of an event type that break the
// event type rules. It matches ErrInvalidEventType.
type InvalidEventTypeError struct {
	Fields []InvalidField
}

func (e *InvalidEventTypeError) Error() string {
	reasons := make([]string, 0, len(e.Fields))
	for _, f := range e.Fields {
		reasons = append(reasons, fmt.Sprintf("%s: %s", f.Field, f.Reason))
	}
	return fmt.Sprintf("%s: %s", ErrInvalidEventType, strings.Join(reasons, "; "))
}

// Is reports whether target is ErrInvalidEventType.
func (e *InvalidEventTypeError) Is(target error) bool {
	return target == ErrInvalidEventType
}

// Validate checks the event type rules of ADR 0004: the duration lies between
// MinEventTypeDuration and MaxEventTypeDuration and is a multiple of SlotStep.
// It returns an *InvalidEventTypeError or nil.
func (et EventType) Validate() error {
	var fields []InvalidField
	if et.Duration < MinEventTypeDuration || et.Duration > MaxEventTypeDuration || et.Duration%SlotStep != 0 {
		fields = append(fields, InvalidField{
			Field: EventTypeDuration,
			Reason: fmt.Sprintf("must be from %d to %d minutes and a multiple of %d",
				int(MinEventTypeDuration.Minutes()), int(MaxEventTypeDuration.Minutes()), int(SlotStep.Minutes())),
		})
	}
	if len(fields) > 0 {
		return &InvalidEventTypeError{Fields: fields}
	}
	return nil
}

// Owner is the single predefined owner of the calendar.
type Owner struct {
	Name string
}

// Booking is time a guest has taken for an event type. Bookings never overlap,
// whatever their event types.
type Booking struct {
	ID          string
	EventTypeID string
	// EventTypeTitle is the title of the event type; stores fill it on read
	// and ignore it on write.
	EventTypeTitle string
	Start          time.Time
	End            time.Time
	GuestName      string
	GuestEmail     string
	CreatedAt      time.Time
}

// NewBooking is a guest's request to book the slot of an event type that
// starts at Start.
type NewBooking struct {
	EventTypeID string
	Start       time.Time
	GuestName   string
	GuestEmail  string
}

// Interval returns the time the booking takes.
func (b Booking) Interval() Interval {
	return Interval{Start: b.Start, End: b.End}
}

// Clock tells the current moment.
type Clock interface {
	Now() time.Time
}

// SystemClock is the Clock of the running server.
type SystemClock struct{}

// Now returns the current moment.
func (SystemClock) Now() time.Time { return time.Now() }

// SlotSchedule is the booking window at a moment and the free slots in it.
type SlotSchedule struct {
	Window Interval
	Slots  []Interval
}

// Store keeps event types and bookings.
type Store interface {
	// CreateEventType stores a new event type or returns ErrEventTypeExists.
	CreateEventType(ctx context.Context, et EventType) error
	// ListEventTypes returns every event type ordered by title.
	ListEventTypes(ctx context.Context) ([]EventType, error)
	// EventType returns the event type with the id or ErrEventTypeNotFound.
	EventType(ctx context.Context, id string) (EventType, error)
	// CreateBooking stores a booking or returns ErrSlotTaken when it overlaps
	// a stored booking of any event type.
	CreateBooking(ctx context.Context, b Booking) error
	// BookingsOverlapping returns the bookings of every event type that
	// overlap the interval, ordered by start.
	BookingsOverlapping(ctx context.Context, interval Interval) ([]Booking, error)
	// BookingsEndingAfter returns the bookings of every event type that end
	// later than the moment, ordered by start.
	BookingsEndingAfter(ctx context.Context, moment time.Time) ([]Booking, error)
}

// Service performs the operations of guests and the owner.
type Service struct {
	store Store
	clock Clock
	owner Owner
}

// NewService builds a Service over the store; clock tells it the current moment.
func NewService(store Store, clock Clock, owner Owner) *Service {
	return &Service{store: store, clock: clock, owner: owner}
}

// Owner returns the owner of the calendar.
func (s *Service) Owner() Owner {
	return s.owner
}

// CreateEventType adds an event type. It returns an *InvalidEventTypeError,
// matching ErrInvalidEventType, when the event type breaks the event type
// rules, and ErrEventTypeExists when its id is taken.
func (s *Service) CreateEventType(ctx context.Context, et EventType) (EventType, error) {
	if err := et.Validate(); err != nil {
		return EventType{}, err
	}
	if err := s.store.CreateEventType(ctx, et); err != nil {
		return EventType{}, err
	}
	return et, nil
}

// ListEventTypes returns every event type ordered by title.
func (s *Service) ListEventTypes(ctx context.Context) ([]EventType, error) {
	return s.store.ListEventTypes(ctx)
}

// EventType returns the event type with the id or ErrEventTypeNotFound.
func (s *Service) EventType(ctx context.Context, id string) (EventType, error) {
	return s.store.EventType(ctx, id)
}

// Slots returns the current booking window and the free slots of the event
// type in it, or ErrEventTypeNotFound.
func (s *Service) Slots(ctx context.Context, eventTypeID string) (SlotSchedule, error) {
	et, err := s.store.EventType(ctx, eventTypeID)
	if err != nil {
		return SlotSchedule{}, err
	}
	now := s.clock.Now()
	window := WindowAt(now)
	bookings, err := s.store.BookingsOverlapping(ctx, window)
	if err != nil {
		return SlotSchedule{}, err
	}
	booked := make([]Interval, 0, len(bookings))
	for _, b := range bookings {
		booked = append(booked, b.Interval())
	}
	return SlotSchedule{Window: window, Slots: Slots(et, booked, now)}, nil
}

// Book books the slot of the event type that starts at nb.Start. It returns
// ErrEventTypeNotFound for an unknown event type, ErrSlotUnavailable when the
// start is not a slot start by the schedule rules, and ErrSlotTaken when the
// time overlaps a booking of any event type.
func (s *Service) Book(ctx context.Context, nb NewBooking) (Booking, error) {
	et, err := s.store.EventType(ctx, nb.EventTypeID)
	if err != nil {
		return Booking{}, err
	}
	now := s.clock.Now()
	interval := Interval{Start: nb.Start.UTC(), End: nb.Start.Add(et.Duration).UTC()}
	if !isSlotStart(Slots(et, nil, now), interval.Start) {
		return Booking{}, fmt.Errorf("book %s at %s: %w", et.ID, interval.Start, ErrSlotUnavailable)
	}
	// The store rejects an overlap anyway; checking first answers without
	// relying on a database error in the common case.
	overlapping, err := s.store.BookingsOverlapping(ctx, interval)
	if err != nil {
		return Booking{}, err
	}
	if len(overlapping) > 0 {
		return Booking{}, fmt.Errorf("book %s at %s: %w", et.ID, interval.Start, ErrSlotTaken)
	}

	b := Booking{
		ID:             rand.Text(),
		EventTypeID:    et.ID,
		EventTypeTitle: et.Title,
		Start:          interval.Start,
		End:            interval.End,
		GuestName:      nb.GuestName,
		GuestEmail:     nb.GuestEmail,
		// Stores keep whole seconds.
		CreatedAt: now.UTC().Truncate(time.Second),
	}
	if err := s.store.CreateBooking(ctx, b); err != nil {
		return Booking{}, err
	}
	return b, nil
}

// UpcomingBookings returns the bookings of every event type that have not
// ended yet, ordered by start.
func (s *Service) UpcomingBookings(ctx context.Context) ([]Booking, error) {
	return s.store.BookingsEndingAfter(ctx, s.clock.Now())
}

func isSlotStart(slots []Interval, start time.Time) bool {
	for _, slot := range slots {
		if slot.Start.Equal(start) {
			return true
		}
	}
	return false
}
