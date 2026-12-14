import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { client } from '@/api/generated/client.gen'
import { server } from './msw-server'

// Node's fetch needs absolute URLs; the app itself calls the API on its own origin.
client.setConfig({ baseUrl: window.location.origin })

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' })
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
})

afterAll(() => {
  server.close()
})
