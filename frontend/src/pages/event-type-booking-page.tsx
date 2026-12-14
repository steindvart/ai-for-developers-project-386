import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, CalendarCheck, Clock, Globe } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import type { EventType, Owner, Problem, Slot } from '@/api/generated'
import {
  getEventTypeOptions,
  getOwnerOptions,
  listEventTypeSlotsOptions,
} from '@/api/generated/@tanstack/react-query.gen'
import { SlotPicker } from '@/components/slot-picker'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatDuration } from '@/lib/duration'
import { dayKey, formatDay, formatTime, timeZoneNote } from '@/lib/owner-time'

/** The guest picks a free slot of one event type, reached by its booking link. */
export function EventTypeBookingPage() {
  const { eventTypeId = '' } = useParams()
  const eventType = useQuery({
    ...getEventTypeOptions({ path: { id: eventTypeId } }),
    // An unknown id stays unknown: show the message at once instead of retrying.
    retry: (failures, error) => !isNotFound(error) && failures < 3,
  })
  const owner = useQuery(getOwnerOptions())

  if (eventType.isError) {
    return isNotFound(eventType.error) ? <UnknownEventType /> : <LoadFailed />
  }
  if (eventType.isPending) {
    return <p className="text-muted-foreground">Загружаем тип встречи…</p>
  }

  return (
    <section className="flex flex-col gap-6">
      <Button asChild variant="ghost" size="sm" className="self-start text-muted-foreground">
        <Link to="/book">
          <ArrowLeft aria-hidden />
          Все типы встреч
        </Link>
      </Button>
      <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <EventTypeSummary eventType={eventType.data} owner={owner.data} />
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Выберите день и время</h2>
            </CardTitle>
            {owner.data && (
              <CardDescription className="flex items-center gap-1.5">
                <Globe className="size-3.5" aria-hidden />
                {timeZoneNote(owner.data.timeZone)}
              </CardDescription>
            )}
          </CardHeader>
          <CardContent>
            {owner.isError ? (
              <LoadFailed />
            ) : (
              <FreeTime eventTypeId={eventTypeId} owner={owner.data} />
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}

function EventTypeSummary({ eventType, owner }: { eventType: EventType; owner?: Owner }) {
  return (
    <Card className="lg:sticky lg:top-6">
      <CardHeader className="gap-2">
        {owner && <p className="text-sm text-muted-foreground">{owner.name}</p>}
        <h1 className="text-2xl font-semibold tracking-tight">{eventType.title}</h1>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Badge variant="secondary" className="gap-1">
          <Clock aria-hidden />
          {formatDuration(eventType.durationMinutes)}
        </Badge>
        <p className="text-sm whitespace-pre-line text-muted-foreground">{eventType.description}</p>
      </CardContent>
    </Card>
  )
}

function FreeTime({ eventTypeId, owner }: { eventTypeId: string; owner?: Owner }) {
  const slots = useQuery(listEventTypeSlotsOptions({ path: { id: eventTypeId } }))
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null)

  if (slots.isError) {
    return <LoadFailed />
  }
  if (slots.isPending || !owner) {
    return <p className="text-muted-foreground">Загружаем свободное время…</p>
  }
  return (
    <div className="flex flex-col gap-6">
      <SlotPicker
        slots={slots.data}
        timeZone={owner.timeZone}
        workingDays={owner.workingDays}
        selectedSlot={selectedSlot}
        onSelectSlot={setSelectedSlot}
      />
      {selectedSlot && <SelectedSlot slot={selectedSlot} timeZone={owner.timeZone} />}
    </div>
  )
}

function SelectedSlot({ slot, timeZone }: { slot: Slot; timeZone: string }) {
  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-lg bg-muted px-4 py-3 text-sm font-medium"
    >
      <CalendarCheck className="size-4 text-primary" aria-hidden />
      Выбрано: {formatDay(dayKey(slot.startAt, timeZone), 'medium')},{' '}
      {formatTime(slot.startAt, timeZone)}–{formatTime(slot.endAt, timeZone)}
    </p>
  )
}

function UnknownEventType() {
  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-3xl font-semibold tracking-tight">Такого типа встречи нет</h1>
      <p className="text-muted-foreground">
        Возможно, ссылка устарела или в ней опечатка. Выберите тип встречи из списка.
      </p>
      <Button asChild variant="outline">
        <Link to="/book">К списку типов встреч</Link>
      </Button>
    </section>
  )
}

function LoadFailed() {
  return (
    <p role="alert" className="text-destructive">
      Не удалось загрузить данные. Обновите страницу или попробуйте позже.
    </p>
  )
}

// Besides `event_type_not_found`, an id outside the contract (`validation_error`)
// cannot name any event type either.
function isNotFound(error: unknown) {
  if (typeof error !== 'object' || error === null) {
    return false
  }
  const { code } = error as Partial<Problem>
  return code === 'event_type_not_found' || code === 'validation_error'
}
