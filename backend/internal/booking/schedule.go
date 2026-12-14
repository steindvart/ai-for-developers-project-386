package booking

import (
	"time"
	_ "time/tzdata" // the owner time zone must resolve in minimal images without zoneinfo
)

// Schedule rules are fixed by ADR 0004; they are domain constants, not settings.
const (
	// SlotStep is the interval between possible slot starts.
	SlotStep = 15 * time.Minute
	// BookingWindowDays is the number of calendar days in the booking window,
	// today included.
	BookingWindowDays = 14
	// WorkingHoursStart is the time of day, in the owner time zone, when
	// working hours begin.
	WorkingHoursStart = 9 * time.Hour
	// WorkingHoursEnd is the time of day, in the owner time zone, when
	// working hours end.
	WorkingHoursEnd = 18 * time.Hour
	// MinEventTypeDuration is the shortest event type; durations are
	// multiples of SlotStep, so slots always start on the slot step.
	MinEventTypeDuration = SlotStep
	// MaxEventTypeDuration is the longest event type.
	MaxEventTypeDuration = 240 * time.Minute
)

// OwnerTimeZone is the time zone of working hours and of the calendar days of
// the booking window.
var OwnerTimeZone = mustLoadLocation("Europe/Moscow")

// WorkingDays are the days of the week with working hours.
var WorkingDays = []time.Weekday{time.Monday, time.Tuesday, time.Wednesday, time.Thursday, time.Friday}

func mustLoadLocation(name string) *time.Location {
	loc, err := time.LoadLocation(name)
	if err != nil {
		panic(err)
	}
	return loc
}

// Interval is the half-open time range [Start, End).
type Interval struct {
	Start time.Time
	End   time.Time
}

// WindowAt returns the booking window at the moment now: from the start
// of today in the owner time zone to the start of the day after its last day.
// Both bounds are in UTC.
func WindowAt(now time.Time) Interval {
	start := startOfDay(now.In(OwnerTimeZone), 0)
	return Interval{Start: start.UTC(), End: startOfDay(start, BookingWindowDays).UTC()}
}

// startOfDay returns midnight of the day that is days after the day of t, in
// the location of t.
func startOfDay(t time.Time, days int) time.Time {
	return time.Date(t.Year(), t.Month(), t.Day()+days, 0, 0, 0, 0, t.Location())
}

// Slots returns the free slots of the event type in the booking window at the
// moment now, ordered by start. A slot starts on the slot step within working
// hours, lasts as long as the event type, ends no later than working hours
// end, starts strictly after now and overlaps none of the booked intervals.
func Slots(et EventType, booked []Interval, now time.Time) []Interval {
	window := WindowAt(now)
	firstDay := window.Start.In(OwnerTimeZone)
	slots := []Interval{}
	for i := range BookingWindowDays {
		day := startOfDay(firstDay, i)
		if !isWorkingDay(day.Weekday()) {
			continue
		}
		closing := day.Add(WorkingHoursEnd)
		for start := day.Add(WorkingHoursStart); !start.Add(et.Duration).After(closing); start = start.Add(SlotStep) {
			slot := Interval{Start: start.UTC(), End: start.Add(et.Duration).UTC()}
			if !start.After(now) || overlapsAny(slot, booked) {
				continue
			}
			slots = append(slots, slot)
		}
	}
	return slots
}

// Overlaps reports whether the half-open intervals share a moment; intervals
// that only touch do not overlap.
func (i Interval) Overlaps(other Interval) bool {
	return i.Start.Before(other.End) && other.Start.Before(i.End)
}

func overlapsAny(slot Interval, booked []Interval) bool {
	for _, b := range booked {
		if slot.Overlaps(b) {
			return true
		}
	}
	return false
}

func isWorkingDay(d time.Weekday) bool {
	for _, w := range WorkingDays {
		if w == d {
			return true
		}
	}
	return false
}
