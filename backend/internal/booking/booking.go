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

// Store keeps event types.
type Store interface {
	// CreateEventType stores a new event type or returns ErrEventTypeExists.
	CreateEventType(ctx context.Context, et EventType) error
	// ListEventTypes returns every event type ordered by title.
	ListEventTypes(ctx context.Context) ([]EventType, error)
	// EventType returns the event type with the id or ErrEventTypeNotFound.
	EventType(ctx context.Context, id string) (EventType, error)
}

// Service performs the operations of guests and the owner.
type Service struct {
	store Store
}

// NewService builds a Service over the store.
func NewService(store Store) *Service {
	return &Service{store: store}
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
