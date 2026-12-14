import { http, HttpResponse } from 'msw/http'
import { setupServer } from 'msw/node'
import type { Booking, EventType, Owner } from '@/api/generated'

// The owner as GET /api/owner describes it: the fixed schedule rules of ADR 0004.
export const owner: Owner = {
  name: 'Иван Калашников',
  timeZone: 'Europe/Moscow',
  workingDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
  workingHours: { start: '09:00', end: '18:00' },
  slotStepMinutes: 15,
  minEventTypeDurationMinutes: 15,
  maxEventTypeDurationMinutes: 240,
  bookingWindowDays: 14,
}

// Network for page tests. Defaults answer like an empty service; a test that
// needs data overrides a handler with `server.use(...)`.
export const server = setupServer(
  http.get('/api/owner', () => HttpResponse.json(owner)),
  http.get('/api/event-types', () => HttpResponse.json([] satisfies EventType[])),
  http.get('/api/bookings', () => HttpResponse.json([] satisfies Booking[])),
)
