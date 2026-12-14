import type { Weekday } from '@/api/generated'

// Times render in the owner time zone, the one working hours and the booking
// window days are defined in, so the guest sees the same hours as the owner.

/** A calendar date in the owner time zone, `YYYY-MM-DD`. */
export type DayKey = string

const keyFormats = new Map<string, Intl.DateTimeFormat>()

/** Returns the calendar date of an instant in the time zone. */
export function dayKey(instant: string | Date, timeZone: string): DayKey {
  let format = keyFormats.get(timeZone)
  if (!format) {
    format = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
    keyFormats.set(timeZone, format)
  }
  return format.format(new Date(instant))
}

// A day key is already a date in the owner time zone, so it is formatted as
// noon UTC of that date in UTC: no time zone can move it to another day.
function dayDate(day: DayKey) {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, date, 12))
}

function addDays(day: DayKey, days: number): DayKey {
  const date = dayDate(day)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** Lists the calendar days of the booking window `[windowStart, windowEnd)`. */
export function windowDays(windowStart: string, windowEnd: string, timeZone: string): DayKey[] {
  const last = dayKey(new Date(new Date(windowEnd).getTime() - 1), timeZone)
  const days: DayKey[] = []
  for (let day = dayKey(windowStart, timeZone); day <= last; day = addDays(day, 1)) {
    days.push(day)
  }
  return days
}

const weekdays: Weekday[] = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
]

export function weekdayOf(day: DayKey): Weekday {
  return weekdays[dayDate(day).getUTCDay()]
}

const dayFormats = {
  short: new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', weekday: 'short' }),
  date: new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', day: 'numeric', month: 'short' }),
  medium: new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'long',
  }),
  long: new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }),
}

/**
 * Formats a day: `short` as `вт`, `date` as `15 дек.`, `medium` as
 * `вт, 15 декабря`, `long` as `вторник, 15 декабря`.
 */
export function formatDay(day: DayKey, style: keyof typeof dayFormats) {
  return dayFormats[style].format(dayDate(day))
}

/** Formats the time of an instant in the time zone, for example `09:00`. */
export function formatTime(instant: string, timeZone: string) {
  return new Intl.DateTimeFormat('ru-RU', { timeZone, hour: '2-digit', minute: '2-digit' }).format(
    new Date(instant),
  )
}

/** Formats the time range of a slot or a booking, for example `09:00–09:30`. */
export function formatTimeRange(startAt: string, endAt: string, timeZone: string) {
  return `${formatTime(startAt, timeZone)}–${formatTime(endAt, timeZone)}`
}

const zoneAdjectives: Record<string, string> = { 'Europe/Moscow': 'московское' }

/** Names the time zone for guests, for example `время московское (UTC+3)`. */
export function timeZoneNote(timeZone: string, at = new Date()) {
  const offset = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortOffset' })
    .formatToParts(at)
    .find((part) => part.type === 'timeZoneName')
    ?.value.replace('GMT', 'UTC')
  const utcOffset = offset === 'UTC' ? 'UTC+0' : offset
  const name = zoneAdjectives[timeZone]
  return name ? `время ${name} (${utcOffset})` : `время ${timeZone} (${utcOffset})`
}
