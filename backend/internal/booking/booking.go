// Package booking is the domain of the call booking service: event types,
// schedule rules and the operations guests and the owner perform.
package booking

import (
	"context"
	"errors"
	"time"
)

// ErrEventTypeNotFound means no event type has the requested id.
var ErrEventTypeNotFound = errors.New("event type not found")

// ErrEventTypeExists means another event type already has the id.
var ErrEventTypeExists = errors.New("event type already exists")

// EventType is a call template the owner offers to guests.
type EventType struct {
	ID          string
	Title       string
	Description string
	Duration    time.Duration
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
	Start       time.Time
	End         time.Time
	GuestName   string
	GuestEmail  string
	CreatedAt   time.Time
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
	// BookingsOverlapping returns the bookings of every event type that
	// overlap the interval, ordered by start.
	BookingsOverlapping(ctx context.Context, interval Interval) ([]Booking, error)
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

// CreateEventType adds an event type, or returns ErrEventTypeExists when its
// id is taken.
func (s *Service) CreateEventType(ctx context.Context, et EventType) (EventType, error) {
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
