import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { expect, test } from 'vitest'
import type { Booking, EventType, NewBooking, Owner, Problem } from '@/api/generated'
import { renderApp } from '@/test/render-app'
import { owner, server } from '@/test/msw-server'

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
  // The form waits for the schedule rules that bound the durations.
  await screen.findByRole('combobox', { name: 'Длительность' })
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

// Bookings as GET /api/bookings answers: by start. The third one starts at
// 00:30 on Wednesday in Moscow while it is still Tuesday in UTC.
const upcoming: Booking[] = [
  {
    id: 'b1',
    eventTypeId: 'intro',
    eventTypeTitle: 'Знакомство',
    startAt: '2026-12-15T07:00:00Z',
    endAt: '2026-12-15T07:30:00Z',
    guestName: 'Анна Петрова',
    guestEmail: 'anna@example.com',
    createdAt: '2026-12-14T09:05:00Z',
  },
  {
    id: 'b2',
    eventTypeId: 'consultation',
    eventTypeTitle: 'Консультация',
    startAt: '2026-12-15T11:00:00Z',
    endAt: '2026-12-15T12:00:00Z',
    guestName: 'Борис Иванов',
    guestEmail: 'boris@example.com',
    createdAt: '2026-12-14T09:10:00Z',
  },
  {
    id: 'b3',
    eventTypeId: 'workshop',
    eventTypeTitle: 'Воркшоп',
    startAt: '2026-12-15T21:30:00Z',
    endAt: '2026-12-15T23:30:00Z',
    guestName: 'Вера Смирнова',
    guestEmail: 'vera@example.com',
    createdAt: '2026-12-14T09:15:00Z',
  },
]

test('lists upcoming bookings of all event types grouped by day in Moscow time', async () => {
  server.use(http.get('/api/bookings', () => HttpResponse.json(upcoming)))

  renderApp('/admin')

  const panel = screen.getByRole('tabpanel', { name: 'Предстоящие бронирования' })
  const tuesday = await within(panel).findByRole('region', { name: 'вт, 15 декабря' })
  const tuesdayRows = within(tuesday).getAllByRole('listitem')
  expect(tuesdayRows.map((row) => row.textContent)).toEqual([
    '10:00–10:30ЗнакомствоАнна Петроваanna@example.com',
    '14:00–15:00КонсультацияБорис Ивановboris@example.com',
  ])
  expect(within(tuesdayRows[0]).getByRole('link', { name: 'anna@example.com' })).toHaveAttribute(
    'href',
    'mailto:anna@example.com',
  )
  const wednesday = within(panel).getByRole('region', { name: 'ср, 16 декабря' })
  const wednesdayRows = within(wednesday).getAllByRole('listitem')
  expect(wednesdayRows.map((row) => row.textContent)).toEqual([
    '00:30–02:30ВоркшопВера Смирноваvera@example.com',
  ])
  expect(within(panel).getAllByRole('region')).toHaveLength(2)
})

test('tells the owner when there are no upcoming bookings', async () => {
  renderApp('/admin')

  const panel = screen.getByRole('tabpanel', { name: 'Предстоящие бронирования' })

  expect(await within(panel).findByText('Пока нет предстоящих бронирований.')).toBeInTheDocument()
  expect(within(panel).queryByRole('region')).not.toBeInTheDocument()
})

test('tells the owner when the bookings cannot be loaded', async () => {
  server.use(http.get('/api/bookings', () => new HttpResponse(null, { status: 500 })))

  renderApp('/admin')

  expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось загрузить бронирования')
})

test('a booking a guest makes is in the owner list after going back to the owner area', async () => {
  const stored: Booking[] = []
  server.use(
    http.get('/api/bookings', () => HttpResponse.json(stored)),
    http.post('/api/bookings', async ({ request }) => {
      const body = (await request.json()) as NewBooking
      const booking: Booking = {
        id: 'b1',
        eventTypeId: body.eventTypeId,
        eventTypeTitle: 'Знакомство',
        startAt: body.startAt,
        endAt: '2026-12-15T07:00:00Z',
        guestName: body.guestName,
        guestEmail: body.guestEmail,
        createdAt: '2026-12-14T09:05:00Z',
      }
      stored.push(booking)
      return HttpResponse.json(booking, { status: 201 })
    }),
    http.get('/api/event-types', () => HttpResponse.json([intro])),
    http.get('/api/event-types/intro', () => HttpResponse.json(intro)),
    http.get('/api/event-types/intro/slots', () =>
      HttpResponse.json({
        timeZone: 'Europe/Moscow',
        windowStart: '2026-12-13T21:00:00Z',
        windowEnd: '2026-12-27T21:00:00Z',
        slots: [{ startAt: '2026-12-15T06:30:00Z', endAt: '2026-12-15T07:00:00Z' }],
      }),
    ),
  )
  renderApp('/admin')
  await screen.findByText('Пока нет предстоящих бронирований.')

  await userEvent.click(screen.getByRole('link', { name: 'Записаться' }))
  await userEvent.click(await screen.findByRole('link', { name: /Знакомство/ }))
  await userEvent.click(await screen.findByRole('button', { name: '09:30' }))
  await userEvent.type(screen.getByRole('textbox', { name: 'Имя' }), 'Анна Петрова')
  await userEvent.type(screen.getByRole('textbox', { name: 'Email' }), 'anna@example.com')
  await userEvent.click(screen.getByRole('button', { name: 'Забронировать' }))
  await screen.findByRole('heading', { level: 1, name: 'Вы записаны' })
  await userEvent.click(screen.getByRole('link', { name: 'Для владельца' }))

  const day = await screen.findByRole('region', { name: 'вт, 15 декабря' })
  expect(within(day).getByText('Анна Петрова')).toBeInTheDocument()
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

// Schedule rules other than the fixed ones, so the form shows it reads them.
function serveOtherDurationBounds() {
  server.use(
    http.get('/api/owner', () =>
      HttpResponse.json({
        ...owner,
        slotStepMinutes: 30,
        minEventTypeDurationMinutes: 30,
        maxEventTypeDurationMinutes: 120,
      } satisfies Owner),
    ),
  )
}

test('offers durations within the owner bounds on the slot step', async () => {
  serveOtherDurationBounds()
  serveEventTypes([])
  await openEventTypesTab()

  const options = within(screen.getByRole('combobox', { name: 'Длительность' })).getAllByRole(
    'option',
  )

  expect(options.map((option) => option.getAttribute('value'))).toEqual(['30', '60', '90', '120'])
})

test('explains a rejected duration with the owner bounds', async () => {
  serveOtherDurationBounds()
  server.use(
    http.post('/api/event-types', () =>
      problem({
        status: 400,
        code: 'validation_error',
        title: 'Request does not match the API contract',
        detail: 'One or more values are invalid.',
        fieldErrors: [{ field: 'durationMinutes', message: 'number must be at most 120' }],
      }),
    ),
  )
  await openEventTypesTab()

  await fillForm({ id: 'intro', title: 'Знакомство', description: 'Созвон', duration: '30' })
  await userEvent.click(screen.getByRole('button', { name: 'Создать тип встречи' }))

  expect(await screen.findByRole('combobox', { name: 'Длительность' })).toHaveAccessibleDescription(
    'Выберите длительность от 30 до 120 минут, кратную 30.',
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
