import { http, HttpResponse } from 'msw/http'
import { setupServer } from 'msw/node'
import type { EventType } from '@/api/generated'

// Network for page tests. Defaults answer like an empty service; a test that
// needs data overrides a handler with `server.use(...)`.
export const server = setupServer(
  http.get('/api/event-types', () => HttpResponse.json([] satisfies EventType[])),
)
