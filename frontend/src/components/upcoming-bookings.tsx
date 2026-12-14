import { useQuery } from '@tanstack/react-query'
import { CalendarX2, Mail, User } from 'lucide-react'
import type { Booking } from '@/api/generated'
import { getOwnerOptions, listBookingsOptions } from '@/api/generated/@tanstack/react-query.gen'
import { Badge } from '@/components/ui/badge'
import { type DayKey, dayKey, formatDay, formatTime, timeZoneNote } from '@/lib/owner-time'

/** Upcoming bookings of every event type, grouped by day in the owner time zone. */
export function UpcomingBookings() {
  const bookings = useQuery(listBookingsOptions())
  const owner = useQuery(getOwnerOptions())

  if (bookings.isPending || owner.isPending) {
    return <p className="text-muted-foreground">Загружаем бронирования…</p>
  }
  if (bookings.isError || owner.isError) {
    return (
      <p role="alert" className="text-destructive">
        Не удалось загрузить бронирования. Обновите страницу или попробуйте позже.
      </p>
    )
  }
  if (bookings.data.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-10 text-center">
        <CalendarX2 className="size-8 text-muted-foreground" aria-hidden />
        <p className="font-medium">Пока нет предстоящих бронирований.</p>
        <p className="text-sm text-muted-foreground">
          Когда гость запишется на звонок, бронирование появится здесь.
        </p>
      </div>
    )
  }

  const { timeZone } = owner.data
  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">{capitalize(timeZoneNote(timeZone))}</p>
      {groupByDay(bookings.data, timeZone).map(({ day, bookings: dayBookings }) => (
        <section key={day} aria-labelledby={`day-${day}`} className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <h2 id={`day-${day}`} className="text-lg font-semibold">
              {formatDay(day, 'medium')}
            </h2>
            <Badge variant="secondary">{dayBookings.length}</Badge>
          </div>
          <ul className="grid gap-3">
            {dayBookings.map((booking) => (
              <BookingItem key={booking.id} booking={booking} timeZone={timeZone} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function BookingItem({ booking, timeZone }: { booking: Booking; timeZone: string }) {
  return (
    <li className="grid gap-x-6 gap-y-2 rounded-xl border bg-card p-5 sm:grid-cols-[9rem_minmax(0,1fr)]">
      <p className="text-lg font-semibold tabular-nums">
        {formatTime(booking.startAt, timeZone)}–{formatTime(booking.endAt, timeZone)}
      </p>
      <div className="flex flex-col gap-1.5">
        <p className="font-medium">{booking.eventTypeTitle}</p>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <User className="size-3.5 shrink-0" aria-hidden />
          <span>{booking.guestName}</span>
        </p>
        <p className="flex items-center gap-1.5 text-sm">
          <Mail className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <a
            href={`mailto:${booking.guestEmail}`}
            className="break-all text-primary underline-offset-4 hover:underline"
          >
            {booking.guestEmail}
          </a>
        </p>
      </div>
    </li>
  )
}

// The server orders bookings by start, so days and bookings inside a day come out in order.
function groupByDay(bookings: Booking[], timeZone: string) {
  const days: { day: DayKey; bookings: Booking[] }[] = []
  for (const booking of bookings) {
    const day = dayKey(booking.startAt, timeZone)
    const last = days.at(-1)
    if (last?.day === day) {
      last.bookings.push(booking)
    } else {
      days.push({ day, bookings: [booking] })
    }
  }
  return days
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
