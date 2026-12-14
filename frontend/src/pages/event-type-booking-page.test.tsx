import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { expect, test } from 'vitest'
import type { Booking, EventType, EventTypeSlots, NewBooking, Problem } from '@/api/generated'
import { renderApp } from '@/test/render-app'
import { server } from '@/test/msw-server'

const intro: EventType = {
  id: 'intro',
  title: 'Знакомство',
  description: 'Короткий созвон',
  durationMinutes: 30,
}

// The window of Monday, 14 December 2026, in Moscow (UTC+3). Today has no
// free slots left, Thursday and Friday are fully booked.
const introSlots: EventTypeSlots = {
  timeZone: 'Europe/Moscow',
  windowStart: '2026-12-13T21:00:00Z',
  windowEnd: '2026-12-27T21:00:00Z',
  slots: [
    { startAt: '2026-12-15T06:00:00Z', endAt: '2026-12-15T06:30:00Z' },
    { startAt: '2026-12-15T06:30:00Z', endAt: '2026-12-15T07:00:00Z' },
    { startAt: '2026-12-15T11:00:00Z', endAt: '2026-12-15T11:30:00Z' },
    { startAt: '2026-12-16T07:15:00Z', endAt: '2026-12-16T07:45:00Z' },
    { startAt: '2026-12-21T14:30:00Z', endAt: '2026-12-21T15:00:00Z' },
  ],
}

function serveIntro() {
  server.use(
    http.get('/api/event-types', () => HttpResponse.json([intro])),
    http.get('/api/event-types/intro', () => HttpResponse.json(intro)),
    http.get('/api/event-types/intro/slots', () => HttpResponse.json(introSlots)),
  )
}

function dayButtons() {
  return within(screen.getByRole('group', { name: 'Дни' })).getAllByRole('button')
}

function slotButtons() {
  return within(screen.getByRole('group', { name: 'Свободное время' })).getAllByRole('button')
}

test('a guest picks an event type and sees its free time', async () => {
  serveIntro()
  renderApp('/book')

  await userEvent.click(await screen.findByRole('link', { name: /Знакомство/ }))

  expect(await screen.findByRole('heading', { level: 1, name: 'Знакомство' })).toBeInTheDocument()
  expect(screen.getByText('Короткий созвон')).toBeInTheDocument()
  expect(screen.getByText('30 мин')).toBeInTheDocument()
  expect(await screen.findByText('время московское (UTC+3)')).toBeInTheDocument()
})

test('shows the 14 days of the window with the first day with slots selected', async () => {
  serveIntro()
  renderApp('/book/intro')

  await screen.findByRole('group', { name: 'Свободное время' })

  const days = dayButtons()
  expect(days.map((day) => day.textContent)).toEqual([
    'пн14 дек.',
    'вт15 дек.',
    'ср16 дек.',
    'чт17 дек.',
    'пт18 дек.',
    'сб19 дек.',
    'вс20 дек.',
    'пн21 дек.',
    'вт22 дек.',
    'ср23 дек.',
    'чт24 дек.',
    'пт25 дек.',
    'сб26 дек.',
    'вс27 дек.',
  ])
  expect(screen.getByRole('button', { name: 'вт, 15 декабря' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(screen.getByRole('heading', { name: 'вторник, 15 декабря' })).toBeInTheDocument()
  expect(slotButtons().map((slot) => slot.textContent)).toEqual(['09:00', '09:30', '14:00'])
})

test('disables weekends and days without free slots', async () => {
  serveIntro()
  renderApp('/book/intro')
  await screen.findByRole('group', { name: 'Свободное время' })

  const enabled = dayButtons()
    .filter((day) => !(day as HTMLButtonElement).disabled)
    .map((day) => day.getAttribute('aria-label'))

  expect(enabled).toEqual(['вт, 15 декабря', 'ср, 16 декабря', 'пн, 21 декабря'])
  expect(screen.getByRole('button', { name: 'сб, 19 декабря' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'чт, 17 декабря' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'пн, 14 декабря' })).toBeDisabled()
})

test('shows the free slots of the chosen day', async () => {
  serveIntro()
  renderApp('/book/intro')
  await screen.findByRole('group', { name: 'Свободное время' })

  await userEvent.click(screen.getByRole('button', { name: 'пн, 21 декабря' }))

  expect(screen.getByRole('button', { name: 'пн, 21 декабря' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(screen.getByRole('button', { name: 'вт, 15 декабря' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  expect(screen.getByRole('heading', { name: 'понедельник, 21 декабря' })).toBeInTheDocument()
  expect(slotButtons().map((slot) => slot.textContent)).toEqual(['17:30'])
})

test('highlights the chosen slot', async () => {
  serveIntro()
  renderApp('/book/intro')
  await screen.findByRole('group', { name: 'Свободное время' })

  await userEvent.click(screen.getByRole('button', { name: '09:30' }))

  expect(screen.getByRole('button', { name: '09:30' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: '09:00' })).toHaveAttribute('aria-pressed', 'false')
  expect(screen.getByRole('status')).toHaveTextContent('Выбрано: вт, 15 декабря, 09:30–10:00')
})

test('tells the guest when the window has no free time', async () => {
  serveIntro()
  server.use(
    http.get('/api/event-types/intro/slots', () =>
      HttpResponse.json({ ...introSlots, slots: [] } satisfies EventTypeSlots),
    ),
  )
  renderApp('/book/intro')

  expect(
    await screen.findByText('В ближайшие две недели свободного времени нет. Загляните позже.'),
  ).toBeInTheDocument()
  expect(dayButtons().every((day) => (day as HTMLButtonElement).disabled)).toBe(true)
})

test('a link to an unknown event type leads back to the list', async () => {
  server.use(
    http.get('/api/event-types/missing', () =>
      HttpResponse.json(
        {
          status: 404,
          code: 'event_type_not_found',
          title: 'Event type not found',
          detail: 'No event type has this id.',
        } satisfies Problem,
        { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
      ),
    ),
  )
  renderApp('/book/missing')

  expect(
    await screen.findByRole('heading', { level: 1, name: 'Такого типа встречи нет' }),
  ).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: 'К списку типов встреч' }))
  expect(
    screen.getByRole('heading', { level: 1, name: 'Выберите тип встречи' }),
  ).toBeInTheDocument()
})

test('a link with an id that cannot exist is an unknown event type too', async () => {
  server.use(
    http.get('/api/event-types/Not_A_Slug', () =>
      HttpResponse.json(
        {
          status: 400,
          code: 'validation_error',
          title: 'Request does not match the API contract',
          detail: 'One or more values are invalid.',
          fieldErrors: [{ field: 'id', message: "string doesn't match the regular expression" }],
        } satisfies Problem,
        { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
      ),
    ),
  )
  renderApp('/book/Not_A_Slug')

  expect(
    await screen.findByRole('heading', { level: 1, name: 'Такого типа встречи нет' }),
  ).toBeInTheDocument()
})

const problemHeaders = { 'Content-Type': 'application/problem+json' }

/** Picks Tuesday 15 December, 09:30 in Moscow, and fills the guest fields. */
async function fillBookingForm() {
  await userEvent.click(await screen.findByRole('button', { name: '09:30' }))
  await userEvent.type(screen.getByRole('textbox', { name: 'Имя' }), '  Анна Петрова ')
  await userEvent.type(screen.getByRole('textbox', { name: 'Email' }), 'anna@example.com')
}

function bookingOf(request: NewBooking): Booking {
  return {
    id: 'b1',
    eventTypeId: request.eventTypeId,
    eventTypeTitle: 'Знакомство',
    startAt: request.startAt,
    endAt: '2026-12-15T07:00:00Z',
    guestName: request.guestName,
    guestEmail: request.guestEmail,
    createdAt: '2026-12-14T09:05:00Z',
  }
}

test('a guest books the chosen slot and sees the confirmation', async () => {
  serveIntro()
  const requests: NewBooking[] = []
  server.use(
    http.post('/api/bookings', async ({ request }) => {
      const body = (await request.json()) as NewBooking
      requests.push(body)
      return HttpResponse.json(bookingOf(body), { status: 201 })
    }),
  )
  renderApp('/book/intro')

  await fillBookingForm()
  await userEvent.click(screen.getByRole('button', { name: 'Забронировать' }))

  expect(await screen.findByRole('heading', { level: 1, name: 'Вы записаны' })).toBeInTheDocument()
  expect(requests).toEqual([
    {
      eventTypeId: 'intro',
      startAt: '2026-12-15T06:30:00Z',
      guestName: 'Анна Петрова',
      guestEmail: 'anna@example.com',
    },
  ])
  const details = screen.getByRole('list', { name: 'Бронирование' })
  expect(within(details).getByText('Знакомство')).toBeInTheDocument()
  expect(within(details).getByText('вторник, 15 декабря')).toBeInTheDocument()
  expect(within(details).getByText('09:30–10:00')).toBeInTheDocument()
  expect(within(details).getByText('время московское (UTC+3)')).toBeInTheDocument()
  expect(within(details).getByText('anna@example.com')).toBeInTheDocument()
})

test('after booking the free time is loaded again without the booked slot', async () => {
  serveIntro()
  server.use(
    http.post('/api/bookings', async ({ request }) => {
      const body = (await request.json()) as NewBooking
      server.use(
        http.get('/api/event-types/intro/slots', () =>
          HttpResponse.json({
            ...introSlots,
            slots: introSlots.slots.filter((slot) => slot.startAt !== body.startAt),
          } satisfies EventTypeSlots),
        ),
      )
      return HttpResponse.json(bookingOf(body), { status: 201 })
    }),
  )
  renderApp('/book/intro')
  await fillBookingForm()
  await userEvent.click(screen.getByRole('button', { name: 'Забронировать' }))

  await userEvent.click(await screen.findByRole('button', { name: 'Выбрать другое время' }))

  await screen.findByRole('group', { name: 'Свободное время' })
  expect(slotButtons().map((slot) => slot.textContent)).toEqual(['09:00', '14:00'])
  expect(screen.queryByRole('textbox', { name: 'Имя' })).not.toBeInTheDocument()
})

test('shows the server field errors next to the fields', async () => {
  serveIntro()
  server.use(
    http.post('/api/bookings', () =>
      HttpResponse.json(
        {
          status: 400,
          code: 'validation_error',
          title: 'Request does not match the API contract',
          detail: 'One or more values are invalid.',
          fieldErrors: [{ field: 'guestEmail', message: 'not an email address' }],
        } satisfies Problem,
        { status: 400, headers: problemHeaders },
      ),
    ),
  )
  renderApp('/book/intro')
  await fillBookingForm()

  await userEvent.click(screen.getByRole('button', { name: 'Забронировать' }))

  const email = screen.getByRole('textbox', { name: 'Email' })
  await expect.poll(() => email.getAttribute('aria-invalid')).toBe('true')
  expect(email).toHaveAccessibleDescription('Введите email в виде name@example.com.')
  expect(screen.getByRole('textbox', { name: 'Имя' })).toHaveAttribute('aria-invalid', 'false')
  expect(screen.queryByRole('heading', { name: 'Вы записаны' })).not.toBeInTheDocument()
})

test('when the time is already taken the guest picks another one without retyping', async () => {
  serveIntro()
  server.use(
    http.post('/api/bookings', () => {
      // Someone else has just booked 09:30.
      server.use(
        http.get('/api/event-types/intro/slots', () =>
          HttpResponse.json({
            ...introSlots,
            slots: introSlots.slots.filter((slot) => slot.startAt !== '2026-12-15T06:30:00Z'),
          } satisfies EventTypeSlots),
        ),
      )
      return HttpResponse.json(
        {
          status: 409,
          code: 'slot_taken',
          title: 'Slot taken',
          detail: 'The time overlaps another booking.',
        } satisfies Problem,
        { status: 409, headers: problemHeaders },
      )
    }),
  )
  renderApp('/book/intro')
  await fillBookingForm()

  await userEvent.click(screen.getByRole('button', { name: 'Забронировать' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Это время уже заняли, выберите другое',
  )
  await expect.poll(() => slotButtons().map((slot) => slot.textContent)).toEqual(['09:00', '14:00'])
  expect(screen.getByRole('textbox', { name: 'Имя' })).toHaveValue('  Анна Петрова ')
  expect(screen.getByRole('textbox', { name: 'Email' })).toHaveValue('anna@example.com')
  expect(screen.getByRole('button', { name: 'Забронировать' })).toBeDisabled()

  await userEvent.click(screen.getByRole('button', { name: '09:00' }))

  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Забронировать' })).toBeEnabled()
})
