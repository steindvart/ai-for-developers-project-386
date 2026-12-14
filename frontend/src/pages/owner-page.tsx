import { useQuery } from '@tanstack/react-query'
import { CalendarClock, Clock, Link2, ListChecks } from 'lucide-react'
import type { EventType } from '@/api/generated'
import { getOwnerOptions, listEventTypesOptions } from '@/api/generated/@tanstack/react-query.gen'
import { EventTypeForm } from '@/components/event-type-form'
import { UpcomingBookings } from '@/components/upcoming-bookings'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatDuration } from '@/lib/duration'

export function OwnerPage() {
  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Раздел владельца</h1>
        <p className="text-muted-foreground">
          Предстоящие бронирования гостей и типы встреч, которые вы им предлагаете.
        </p>
      </div>

      <Tabs defaultValue="bookings" className="gap-6">
        <TabsList>
          <TabsTrigger value="bookings">
            <CalendarClock aria-hidden />
            Предстоящие бронирования
          </TabsTrigger>
          <TabsTrigger value="event-types">
            <ListChecks aria-hidden />
            Типы встреч
          </TabsTrigger>
        </TabsList>
        <TabsContent value="bookings">
          <UpcomingBookings />
        </TabsContent>
        <TabsContent value="event-types">
          <EventTypesTab />
        </TabsContent>
      </Tabs>
    </section>
  )
}

function EventTypesTab() {
  const owner = useQuery(getOwnerOptions())
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <EventTypeList />
      <Card className="lg:sticky lg:top-6">
        <CardHeader>
          <CardTitle>
            <h2>Новый тип встречи</h2>
          </CardTitle>
          <CardDescription>
            Гости увидят его на странице записи сразу после создания.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {owner.isError ? (
            <p role="alert" className="text-destructive">
              Не удалось загрузить правила расписания. Обновите страницу или попробуйте позже.
            </p>
          ) : owner.isPending ? (
            <p className="text-muted-foreground">Загружаем правила расписания…</p>
          ) : (
            <EventTypeForm owner={owner.data} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function EventTypeList() {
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
      <div className="flex flex-col gap-1 rounded-xl border border-dashed p-6">
        <p className="font-medium">Пока нет ни одного типа встречи.</p>
        <p className="text-sm text-muted-foreground">
          Заполните форму «Новый тип встречи», и гости смогут на него записаться.
        </p>
      </div>
    )
  }
  return (
    <ul aria-label="Типы встреч" className="grid gap-3">
      {data.map((eventType) => (
        <EventTypeItem key={eventType.id} eventType={eventType} />
      ))}
    </ul>
  )
}

function EventTypeItem({ eventType }: { eventType: EventType }) {
  return (
    <li className="flex flex-col gap-2 rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-medium">{eventType.title}</h3>
        <Badge variant="secondary" className="gap-1">
          <Clock aria-hidden />
          {formatDuration(eventType.durationMinutes)}
        </Badge>
      </div>
      <p className="text-sm text-muted-foreground">{eventType.description}</p>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link2 className="size-3.5" aria-hidden />
        <span className="font-mono">{eventType.id}</span>
      </p>
    </li>
  )
}
