import { useQuery } from '@tanstack/react-query'
import { Clock } from 'lucide-react'
import type { EventType } from '@/api/generated'
import { listEventTypesOptions } from '@/api/generated/@tanstack/react-query.gen'

const minutes = new Intl.NumberFormat('ru-RU', {
  style: 'unit',
  unit: 'minute',
  unitDisplay: 'short',
})

export function BookingPage() {
  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Выберите тип встречи</h1>
        <p className="text-muted-foreground">
          От типа встречи зависит длительность звонка и свободное время в календаре.
        </p>
      </div>
      <EventTypes />
    </section>
  )
}

function EventTypes() {
  const { data, isPending, isError } = useQuery(listEventTypesOptions())

  if (isPending) {
    return <p className="text-muted-foreground">Загружаем типы встреч…</p>
  }
  if (isError) {
    return (
      <p role="alert" className="text-destructive">
        Не удалось загрузить типы встреч. Обновите страницу или попробуйте позже.
      </p>
    )
  }
  if (data.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-6 text-muted-foreground">
        Владелец пока не добавил ни одного типа встречи.
      </p>
    )
  }
  return (
    <ul aria-label="Типы встреч" className="grid gap-4 sm:grid-cols-2">
      {data.map((eventType) => (
        <EventTypeCard key={eventType.id} eventType={eventType} />
      ))}
    </ul>
  )
}

function EventTypeCard({ eventType }: { eventType: EventType }) {
  return (
    <li className="flex flex-col gap-3 rounded-xl border bg-card p-5">
      <h2 className="font-medium">{eventType.title}</h2>
      <p className="text-sm text-muted-foreground">{eventType.description}</p>
      <p className="mt-auto flex items-center gap-2 text-sm">
        <Clock className="size-4 text-primary" aria-hidden />
        {minutes.format(eventType.durationMinutes)}
      </p>
    </li>
  )
}
