import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw/http'
import { expect, test } from 'vitest'
import type { EventType, Problem } from '@/api/generated'
import { renderApp } from '@/test/render-app'
import { server } from '@/test/msw-server'

test('lists event types with title, description and duration', async () => {
  server.use(
    http.get('/api/event-types', () =>
      HttpResponse.json([
        { id: 'intro', title: 'Знакомство', description: 'Короткий созвон', durationMinutes: 15 },
        {
          id: 'consultation',
          title: 'Консультация',
          description: 'Разбор задачи',
          durationMinutes: 90,
        },
      ] satisfies EventType[]),
    ),
  )

  renderApp('/book')

  const items = within(await screen.findByRole('list', { name: 'Типы встреч' })).getAllByRole(
    'listitem',
  )
  expect(items).toHaveLength(2)
  const [intro, consultation] = items
  expect(within(intro).getByRole('heading', { name: 'Знакомство' })).toBeInTheDocument()
  expect(within(intro).getByText('Короткий созвон')).toBeInTheDocument()
  expect(within(intro).getByText('15 мин')).toBeInTheDocument()
  expect(within(consultation).getByRole('heading', { name: 'Консультация' })).toBeInTheDocument()
  expect(within(consultation).getByText('90 мин')).toBeInTheDocument()
})

test('tells the guest when the owner has no event types yet', async () => {
  server.use(http.get('/api/event-types', () => HttpResponse.json([] satisfies EventType[])))

  renderApp('/book')

  expect(
    await screen.findByText('Владелец пока не добавил ни одного типа встречи.'),
  ).toBeInTheDocument()
  expect(screen.queryByRole('list', { name: 'Типы встреч' })).not.toBeInTheDocument()
})

test('reports a failed request', async () => {
  server.use(
    http.get('/api/event-types', () =>
      HttpResponse.json(
        {
          status: 500,
          code: 'internal_error',
          title: 'Internal server error',
          detail: 'The server failed to process the request.',
        } satisfies Problem,
        { status: 500, headers: { 'Content-Type': 'application/problem+json' } },
      ),
    ),
  )

  renderApp('/book')

  expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось загрузить типы встреч')
})
