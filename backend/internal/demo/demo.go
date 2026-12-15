// Package demo fills an empty calendar with sample event types and a booking,
// so a fresh deploy on an ephemeral disk is not empty after every restart.
package demo

import (
	"context"
	"fmt"
	"time"

	"github.com/steindvart/ai-for-developers-project-386/backend/internal/booking"
)

var eventTypes = []booking.EventType{
	{
		ID:          "intro",
		Title:       "Знакомство",
		Description: "Короткий созвон, чтобы познакомиться и обсудить задачу.",
		Duration:    30 * time.Minute,
	},
	{
		ID:          "consultation",
		Title:       "Консультация",
		Description: "Подробный разбор проекта: архитектура, стек и план работ.",
		Duration:    time.Hour,
	},
	{
		ID:          "code-review",
		Title:       "Код-ревью",
		Description: "Совместный разбор пулл-реквеста или модуля с рекомендациями.",
		Duration:    45 * time.Minute,
	},
}

// sampleBooking is a consultation at 11:00 on the next working day.
var sampleBooking = struct {
	eventTypeID, guestName, guestEmail string
	hour                               int
}{"consultation", "Анна Петрова", "anna@example.com", 11}

// Seed adds the sample event types and booking when the calendar has no event
// types yet; a calendar the owner has started is left as it is.
func Seed(ctx context.Context, svc *booking.Service) error {
	existing, err := svc.ListEventTypes(ctx)
	if err != nil {
		return fmt.Errorf("list event types: %w", err)
	}
	if len(existing) > 0 {
		return nil
	}
	for _, et := range eventTypes {
		if _, err := svc.CreateEventType(ctx, et); err != nil {
			return fmt.Errorf("create event type %s: %w", et.ID, err)
		}
	}
	return bookSample(ctx, svc)
}

func bookSample(ctx context.Context, svc *booking.Service) error {
	ws, err := svc.Slots(ctx, sampleBooking.eventTypeID)
	if err != nil {
		return fmt.Errorf("slots of %s: %w", sampleBooking.eventTypeID, err)
	}
	today := ws.Window.Start.In(booking.OwnerTimeZone).Format(time.DateOnly)
	for _, slot := range ws.Slots {
		local := slot.Start.In(booking.OwnerTimeZone)
		if local.Format(time.DateOnly) == today || local.Hour() != sampleBooking.hour || local.Minute() != 0 {
			continue
		}
		_, err := svc.Book(ctx, booking.NewBooking{
			EventTypeID: sampleBooking.eventTypeID,
			Start:       slot.Start,
			GuestName:   sampleBooking.guestName,
			GuestEmail:  sampleBooking.guestEmail,
		})
		if err != nil {
			return fmt.Errorf("book the sample %s: %w", sampleBooking.eventTypeID, err)
		}
		return nil
	}
	return nil
}
