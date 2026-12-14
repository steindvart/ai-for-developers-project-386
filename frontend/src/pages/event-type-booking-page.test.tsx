import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { expect, test } from 'vitest'
import type { EventType, EventTypeSlots, Problem } from '@/api/generated'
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
