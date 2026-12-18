import { type APIRequestContext, type Page, expect, test } from '@playwright/test'

type NewEventType = {
  id: string
  title: string
  description: string
  durationMinutes: number
}

const slotTakenMessage = 'Это время уже заняли, выберите другое'

test('guest books an event type created by the owner, a second guest loses that time', async ({
  browser,
}) => {
  const owner = await (await browser.newContext()).newPage()
  const guest = await (await browser.newContext()).newPage()
  const lateGuest = await (await browser.newContext()).newPage()
  const eventType = newEventType(30)

  await createEventTypeInOwnerArea(owner, eventType)

  await openFromBookingPage(guest, eventType.title)
  const { time } = await pickFirstSlot(guest)
  // The second guest chooses the same time before the first one books it.
  await openFromBookingPage(lateGuest, eventType.title)
  await pickSlot(lateGuest, time)

  const guestEmail = uniqueEmail('guest')
  await submitBooking(guest, 'Анна Петрова', guestEmail)
  await expect(guest.getByRole('heading', { name: 'Вы записаны' })).toBeVisible()
  const confirmation = guest.getByRole('list', { name: 'Бронирование' })
  await expect(confirmation).toContainText(eventType.title)
  await expect(confirmation).toContainText(`${time}–`)
  await expect(confirmation).toContainText(guestEmail)

  await owner.goto('/admin')
  const booked = owner.getByRole('listitem').filter({ hasText: guestEmail })
  await expect(booked).toContainText(eventType.title)
  await expect(booked).toContainText('Анна Петрова')
  await expect(booked).toContainText(`${time}–`)

  await submitBooking(lateGuest, 'Борис Иванов', uniqueEmail('late-guest'))
  await expect(lateGuest.getByRole('alert')).toHaveText(slotTakenMessage)
  await expect(lateGuest.getByRole('heading', { name: 'Вы записаны' })).toHaveCount(0)
})

test('a booking of one event type takes overlapping time from another', async ({
  browser,
  request,
}) => {
  const hourLong = newEventType(60)
  const halfHour = newEventType(30)
  await createEventType(request, hourLong)
  await createEventType(request, halfHour)
  const guest = await (await browser.newContext()).newPage()
  const otherGuest = await (await browser.newContext()).newPage()

  // Booking links open the booking page directly.
  await guest.goto(`/book/${hourLong.id}`)
  const { day, time } = await pickFirstSlot(guest)
  // The other guest aims at the second half of that hour with a shorter event type.
  await otherGuest.goto(`/book/${halfHour.id}`)
  await otherGuest.getByRole('group', { name: 'Дни' }).getByRole('button', { name: day }).click()
  await pickSlot(otherGuest, addMinutes(time, 30))

  await submitBooking(guest, 'Анна Петрова', uniqueEmail('guest'))
  await expect(guest.getByRole('heading', { name: 'Вы записаны' })).toBeVisible()

  await submitBooking(otherGuest, 'Борис Иванов', uniqueEmail('other-guest'))
  await expect(otherGuest.getByRole('alert')).toHaveText(slotTakenMessage)
})

test('on a phone the calendar shows four days per row', async ({ browser, request }) => {
  const eventType = newEventType(30)
  await createEventType(request, eventType)
  const guest = await (
    await browser.newContext({ viewport: { width: 375, height: 812 } })
  ).newPage()

  await guest.goto(`/book/${eventType.id}`)
  const days = guest.getByRole('group', { name: 'Дни' }).getByRole('button')
  await expect(days).toHaveCount(14)

  const tops = await days.evaluateAll((buttons) =>
    buttons.map((button) => Math.round(button.getBoundingClientRect().top)),
  )
  expect(tops.filter((top) => top === tops[0])).toHaveLength(4)
})

async function createEventTypeInOwnerArea(page: Page, eventType: NewEventType) {
  await page.goto('/admin')
  await page.getByRole('tab', { name: 'Типы встреч' }).click()
  const form = page.getByRole('form', { name: 'Новый тип встречи' })
  await form.getByLabel('Название', { exact: true }).fill(eventType.title)
  await form.getByLabel('Id', { exact: true }).fill(eventType.id)
  await form.getByLabel('Описание', { exact: true }).fill(eventType.description)
  await form
    .getByLabel('Длительность', { exact: true })
    .selectOption(String(eventType.durationMinutes))
  await form.getByRole('button', { name: 'Создать тип встречи' }).click()
  await expect(form.getByRole('status')).toHaveText(`Тип встречи «${eventType.title}» создан.`)
  await expect(page.getByRole('list', { name: 'Типы встреч' })).toContainText(eventType.id)
}

async function createEventType(request: APIRequestContext, eventType: NewEventType) {
  const response = await request.post('/api/event-types', { data: eventType })
  expect(response.status()).toBe(201)
}

async function openFromBookingPage(page: Page, title: string) {
  await page.goto('/book')
  await page.getByRole('link').filter({ hasText: title }).click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
}

/** Picks the earliest free slot and returns its day button label and start time. */
async function pickFirstSlot(page: Page) {
  const slot = page.getByRole('group', { name: 'Свободное время' }).getByRole('button').first()
  const time = (await slot.textContent())?.trim() ?? ''
  await slot.click()
  const day = await page
    .getByRole('group', { name: 'Дни' })
    .getByRole('button', { pressed: true })
    .getAttribute('aria-label')
  return { day: day ?? '', time }
}

async function pickSlot(page: Page, time: string) {
  await page
    .getByRole('group', { name: 'Свободное время' })
    .getByRole('button', { name: time, exact: true })
    .click()
  await expect(page.getByRole('status')).toContainText(`${time}–`)
}

async function submitBooking(page: Page, name: string, email: string) {
  const form = page.getByRole('form', { name: 'Бронирование' })
  await form.getByLabel('Имя', { exact: true }).fill(name)
  await form.getByLabel('Email', { exact: true }).fill(email)
  await form.getByRole('button', { name: 'Забронировать' }).click()
}

function newEventType(durationMinutes: number): NewEventType {
  const id = uniqueId('call')
  return {
    id,
    title: `Звонок ${id}`,
    description: `Тестовый тип встречи на ${durationMinutes} минут`,
    durationMinutes,
  }
}

function uniqueEmail(prefix: string) {
  return `${uniqueId(prefix)}@example.com`
}

function uniqueId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** Adds minutes to a time of day written as HH:MM. */
function addMinutes(time: string, minutes: number) {
  const [hours = 0, mins = 0] = time.split(':').map(Number)
  const total = hours * 60 + mins + minutes
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}
