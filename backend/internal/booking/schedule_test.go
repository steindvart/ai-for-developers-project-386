package booking_test

import (
	"fmt"
	"testing"
	"time"

	"github.com/google/go-cmp/cmp"

	"github.com/steindvart/ai-for-developers-project-386/backend/internal/booking"
)

// moscow is the owner time zone; expected values below are written in it.
var moscow = mustLoadLocation("Europe/Moscow")

func mustLoadLocation(name string) *time.Location {
	loc, err := time.LoadLocation(name)
	if err != nil {
		panic(err)
	}
	return loc
}

// msk parses "2006-01-02 15:04" as Moscow wall time.
func msk(t *testing.T, value string) time.Time {
	t.Helper()
	parsed, err := time.ParseInLocation("2006-01-02 15:04", value, moscow)
	if err != nil {
		t.Fatalf("parse %q: %v", value, err)
	}
	return parsed
}

func TestWindowAt(t *testing.T) {
	tests := []struct {
		name      string
		now       string
		wantStart string
		wantEnd   string
	}{
		{
			name:      "starts today in Moscow and lasts 14 days",
			now:       "2026-12-14 12:05",
			wantStart: "2026-12-14 00:00",
			wantEnd:   "2026-12-28 00:00",
		},
		{
			name:      "Moscow is already on the next day while UTC is not",
			now:       "2026-12-15 01:30",
			wantStart: "2026-12-15 00:00",
			wantEnd:   "2026-12-29 00:00",
		},
		{
			name:      "crosses the new year",
			now:       "2026-12-26 10:00",
			wantStart: "2026-12-26 00:00",
			wantEnd:   "2027-01-09 00:00",
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := booking.WindowAt(msk(t, tt.now).UTC())

			want := booking.Interval{Start: msk(t, tt.wantStart), End: msk(t, tt.wantEnd)}
			if !got.Start.Equal(want.Start) || !got.End.Equal(want.End) {
				t.Errorf("window = [%s, %s), want [%s, %s)", got.Start, got.End, want.Start, want.End)
			}
			if got.Start.Location() != time.UTC || got.End.Location() != time.UTC {
				t.Errorf("window is in %s and %s, want UTC", got.Start.Location(), got.End.Location())
			}
		})
	}
}

// eventType is an event type of the given length in minutes.
func eventType(minutes int) booking.EventType {
	return booking.EventType{ID: "call", Title: "Звонок", Description: "Звонок", Duration: time.Duration(minutes) * time.Minute}
}

// slotDays lists the Moscow dates that have at least one slot, in order.
func slotDays(slots []booking.Interval) []string {
	days := []string{}
	for _, s := range slots {
		day := s.Start.In(moscow).Format("2006-01-02")
		if len(days) == 0 || days[len(days)-1] != day {
			days = append(days, day)
		}
	}
	return days
}

func TestSlotsFallOnWorkingDaysOfTheWindow(t *testing.T) {
	tests := []struct {
		name string
		now  string
		want []string
	}{
		{
			name: "from a Monday morning",
			now:  "2026-12-14 08:00",
			want: []string{
				"2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18",
				"2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25",
			},
		},
		{
			name: "from a Saturday, across the new year",
			now:  "2026-12-19 10:00",
			want: []string{
				"2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25",
				"2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01",
			},
		},
		{
			name: "after working hours today",
			now:  "2026-12-14 18:30",
			want: []string{
				"2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18",
				"2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25",
			},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := booking.Slots(eventType(60), nil, msk(t, tt.now).UTC())

			if diff := cmp.Diff(tt.want, slotDays(got)); diff != "" {
				t.Errorf("days with slots (-want +got):\n%s", diff)
			}
		})
	}
}

// slotsOn lists the slots that start on the Moscow date day as "15:04–15:04".
func slotsOn(slots []booking.Interval, day string) []string {
	out := []string{}
	for _, s := range slots {
		start, end := s.Start.In(moscow), s.End.In(moscow)
		if start.Format("2006-01-02") == day {
			out = append(out, start.Format("15:04")+"–"+end.Format("15:04"))
		}
	}
	return out
}

func TestSlotsOfAFullWorkingDay(t *testing.T) {
	tests := []struct {
		minutes   int
		wantFirst []string
		wantLast  string
		wantCount int
	}{
		{minutes: 15, wantFirst: []string{"09:00–09:15", "09:15–09:30"}, wantLast: "17:45–18:00", wantCount: 36},
		{minutes: 30, wantFirst: []string{"09:00–09:30", "09:15–09:45"}, wantLast: "17:30–18:00", wantCount: 35},
		{minutes: 60, wantFirst: []string{"09:00–10:00", "09:15–10:15"}, wantLast: "17:00–18:00", wantCount: 33},
		{minutes: 90, wantFirst: []string{"09:00–10:30", "09:15–10:45"}, wantLast: "16:30–18:00", wantCount: 31},
		{minutes: 240, wantFirst: []string{"09:00–13:00", "09:15–13:15"}, wantLast: "14:00–18:00", wantCount: 21},
	}
	for _, tt := range tests {
		t.Run(fmt.Sprintf("%d minutes", tt.minutes), func(t *testing.T) {
			// Sunday: Monday is a full working day ahead.
			got := slotsOn(booking.Slots(eventType(tt.minutes), nil, msk(t, "2026-12-13 10:00").UTC()), "2026-12-14")

			if len(got) != tt.wantCount {
				t.Fatalf("got %d slots, want %d: %v", len(got), tt.wantCount, got)
			}
			if diff := cmp.Diff(tt.wantFirst, got[:2]); diff != "" {
				t.Errorf("first slots (-want +got):\n%s", diff)
			}
			if last := got[len(got)-1]; last != tt.wantLast {
				t.Errorf("last slot = %s, want %s", last, tt.wantLast)
			}
		})
	}
}

func TestSlotsToday(t *testing.T) {
	tests := []struct {
		name    string
		minutes int
		now     string
		want    []string
	}{
		{
			name:    "starts that have passed are hidden",
			minutes: 60,
			now:     "2026-12-14 16:05",
			want:    []string{"16:15–17:15", "16:30–17:30", "16:45–17:45", "17:00–18:00"},
		},
		{
			name:    "a start equal to now is hidden",
			minutes: 15,
			now:     "2026-12-14 17:00",
			want:    []string{"17:15–17:30", "17:30–17:45", "17:45–18:00"},
		},
		{
			name:    "no slot fits before the end of working hours",
			minutes: 240,
			now:     "2026-12-14 14:00",
			want:    []string{},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := slotsOn(booking.Slots(eventType(tt.minutes), nil, msk(t, tt.now).UTC()), "2026-12-14")

			if diff := cmp.Diff(tt.want, got); diff != "" {
				t.Errorf("today's slots (-want +got):\n%s", diff)
			}
		})
	}
}

func TestSlotsExcludeBookings(t *testing.T) {
	tests := []struct {
		name    string
		minutes int
		now     string
		booked  [][2]string
		want    []string
	}{
		{
			// The worked example of the slot rules (issue #2).
			name:    "a 30-minute type around a 13:00–14:00 booking",
			minutes: 30,
			now:     "2026-12-14 12:05",
			booked:  [][2]string{{"2026-12-14 13:00", "2026-12-14 14:00"}},
			want: []string{
				"12:15–12:45", "12:30–13:00",
				"14:00–14:30", "14:15–14:45", "14:30–15:00", "14:45–15:15", "15:00–15:30",
				"15:15–15:45", "15:30–16:00", "15:45–16:15", "16:00–16:30", "16:15–16:45",
				"16:30–17:00", "16:45–17:15", "17:00–17:30", "17:15–17:45", "17:30–18:00",
			},
		},
		{
			name:    "a slot may end when a booking starts and start when it ends",
			minutes: 240,
			now:     "2026-12-13 10:00",
			booked:  [][2]string{{"2026-12-14 13:00", "2026-12-14 14:00"}},
			want:    []string{"09:00–13:00", "14:00–18:00"},
		},
		{
			name:    "only the gap between bookings is left",
			minutes: 240,
			now:     "2026-12-13 10:00",
			booked: [][2]string{
				{"2026-12-14 09:30", "2026-12-14 10:00"},
				{"2026-12-14 14:00", "2026-12-14 18:00"},
			},
			want: []string{"10:00–14:00"},
		},
		{
			name:    "a booking on another day changes nothing",
			minutes: 240,
			now:     "2026-12-13 10:00",
			booked:  [][2]string{{"2026-12-15 09:00", "2026-12-15 18:00"}},
			want: []string{
				"09:00–13:00", "09:15–13:15", "09:30–13:30", "09:45–13:45", "10:00–14:00",
				"10:15–14:15", "10:30–14:30", "10:45–14:45", "11:00–15:00", "11:15–15:15",
				"11:30–15:30", "11:45–15:45", "12:00–16:00", "12:15–16:15", "12:30–16:30",
				"12:45–16:45", "13:00–17:00", "13:15–17:15", "13:30–17:30", "13:45–17:45",
				"14:00–18:00",
			},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			booked := make([]booking.Interval, 0, len(tt.booked))
			for _, b := range tt.booked {
				booked = append(booked, booking.Interval{Start: msk(t, b[0]).UTC(), End: msk(t, b[1]).UTC()})
			}

			got := slotsOn(booking.Slots(eventType(tt.minutes), booked, msk(t, tt.now).UTC()), "2026-12-14")

			if diff := cmp.Diff(tt.want, got); diff != "" {
				t.Errorf("Monday's slots (-want +got):\n%s", diff)
			}
		})
	}
}
