import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { expect, test } from 'vitest'
import type { EventType, Problem } from '@/api/generated'
import { renderApp } from '@/test/render-app'
import { server } from '@/test/msw-server'

const intro: EventType = {
  id: 'intro',
  title: 'Знакомство',
  description: 'Короткий созвон',
  durationMinutes: 15,
}

// Answers like the real service: GET lists what POST created, a taken id is a 409.
function serveEventTypes(initial: EventType[]) {
  const stored = [...initial]
  const created: unknown[] = []
  server.use(
    http.get('/api/event-types', () => HttpResponse.json(stored)),
    http.post('/api/event-types', async ({ request }) => {
      const body = (await request.json()) as EventType
      created.push(body)
      if (stored.some((et) => et.id === body.id)) {
        return problem({
          status: 409,
          code: 'event_type_exists',
          title: 'Event type already exists',
          detail: 'Another event type already has this id.',
          fieldErrors: [{ field: 'id', message: 'id is already taken' }],
        })
      }
      stored.push(body)
      return HttpResponse.json(body, { status: 201 })
    }),
  )
  return { created }
}

function problem(body: Problem) {
  return HttpResponse.json(body, {
    status: body.status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}

async function openEventTypesTab() {
  renderApp('/admin')
  await userEvent.click(screen.getByRole('tab', { name: 'Типы встреч' }))
  return screen.getByRole('tabpanel', { name: 'Типы встреч' })
}

async function fillForm(fields: {
  id: string
  title: string
  description: string
  duration: string
}) {
  await userEvent.type(screen.getByRole('textbox', { name: 'Id' }), fields.id)
  await userEvent.type(screen.getByRole('textbox', { name: 'Название' }), fields.title)
  await userEvent.type(screen.getByRole('textbox', { name: 'Описание' }), fields.description)
  await userEvent.selectOptions(
    screen.getByRole('combobox', { name: 'Длительность' }),
    fields.duration,
  )
}

test('opens on upcoming bookings with a tab for event types', () => {
  renderApp('/admin')

  expect(screen.getByRole('heading', { level: 1, name: 'Раздел владельца' })).toBeInTheDocument()
  expect(screen.getByRole('tab', { name: 'Предстоящие бронирования' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  expect(screen.getByRole('tab', { name: 'Типы встреч' })).toHaveAttribute('aria-selected', 'false')
})

test('lists the owner event types', async () => {
  serveEventTypes([intro])

  const panel = await openEventTypesTab()

  const items = within(
    await within(panel).findByRole('list', { name: 'Типы встреч' }),
  ).getAllByRole('listitem')
  expect(items).toHaveLength(1)
  expect(within(items[0]).getByRole('heading', { name: 'Знакомство' })).toBeInTheDocument()
  expect(within(items[0]).getByText('intro')).toBeInTheDocument()
  expect(within(items[0]).getByText('Короткий созвон')).toBeInTheDocument()
  expect(within(items[0]).getByText('15 мин')).toBeInTheDocument()
})

test('tells the owner when there are no event types yet', async () => {
  serveEventTypes([])

  const panel = await openEventTypesTab()

  expect(await within(panel).findByText('Пока нет ни одного типа встречи.')).toBeInTheDocument()
})

test('offers durations from 15 to 240 minutes in 15-minute steps', async () => {
  serveEventTypes([])
  await openEventTypesTab()

  const options = within(screen.getByRole('combobox', { name: 'Длительность' })).getAllByRole(
    'option',
  )

  expect(options.map((option) => option.getAttribute('value'))).toEqual(
    Array.from({ length: 16 }, (_, i) => String((i + 1) * 15)),
  )
})

test('creates an event type and shows it in the list', async () => {
  const { created } = serveEventTypes([intro])
  const panel = await openEventTypesTab()
  await within(panel).findByRole('heading', { name: 'Знакомство' })

  await fillForm({
    id: 'consultation',
    title: 'Консультация',
    description: 'Разбор задачи',
    duration: '90',
  })
  await userEvent.click(screen.getByRole('button', { name: 'Создать тип встречи' }))

  expect(await screen.findByRole('status')).toHaveTextContent('Тип встречи «Консультация» создан')
  expect(created).toEqual([
    {
      id: 'consultation',
      title: 'Консультация',
      description: 'Разбор задачи',
      durationMinutes: 90,
    },
  ])
  const list = within(panel).getByRole('list', { name: 'Типы встреч' })
  expect(await within(list).findByRole('heading', { name: 'Консультация' })).toBeInTheDocument()
  expect(within(list).getByText('90 мин')).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: 'Id' })).toHaveValue('')
})

test('the guest sees a created event type on the booking page', async () => {
  serveEventTypes([])
  await openEventTypesTab()

  await fillForm({
    id: 'intro',
    title: 'Знакомство',
    description: 'Короткий созвон',
    duration: '15',
  })
  await userEvent.click(screen.getByRole('button', { name: 'Создать тип встречи' }))
  await screen.findByRole('status')
  await userEvent.click(screen.getByRole('link', { name: 'Записаться' }))

  const list = await screen.findByRole('list', { name: 'Типы встреч' })
  expect(within(list).getByRole('heading', { name: 'Знакомство' })).toBeInTheDocument()
})

test('shows a taken id at the id field and keeps the entered values', async () => {
  serveEventTypes([intro])
  await openEventTypesTab()

  await fillForm({
    id: 'intro',
    title: 'Другое знакомство',
    description: 'Описание',
    duration: '30',
  })
  await userEvent.click(screen.getByRole('button', { name: 'Создать тип встречи' }))

  const id = screen.getByRole('textbox', { name: 'Id' })
  expect(await screen.findByText('Этот id уже занят. Выберите другой.')).toBeInTheDocument()
  expect(id).toHaveAttribute('aria-invalid', 'true')
  expect(id).toHaveAccessibleDescription(expect.stringContaining('Этот id уже занят'))
  expect(id).toHaveValue('intro')
  expect(screen.getByRole('textbox', { name: 'Название' })).toHaveValue('Другое знакомство')
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

test('shows server validation errors at the matching fields', async () => {
  server.use(
    http.post('/api/event-types', () =>
      problem({
        status: 400,
        code: 'validation_error',
        title: 'Request does not match the API contract',
        detail: 'One or more values are invalid.',
        fieldErrors: [
          { field: 'id', message: 'minimum string length is 3' },
          { field: 'description', message: 'maximum string length is 1000' },
        ],
      }),
    ),
  )
  await openEventTypesTab()

  await fillForm({ id: 'ab', title: 'Знакомство', description: 'Длинно', duration: '30' })
  await userEvent.click(screen.getByRole('button', { name: 'Создать тип встречи' }))

  expect(await screen.findByRole('textbox', { name: 'Id' })).toHaveAccessibleDescription(
    expect.stringContaining('от 3 до 50 символов'),
  )
  expect(screen.getByRole('textbox', { name: 'Описание' })).toHaveAccessibleDescription(
    expect.stringContaining('до 1000 символов'),
  )
  expect(screen.getByRole('textbox', { name: 'Название' })).not.toHaveAttribute(
    'aria-invalid',
    'true',
  )
})
