import { ArrowRight, CalendarCheck, Clock, ListChecks } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

const steps = [
  {
    icon: ListChecks,
    title: 'Выберите тип встречи',
    text: 'Короткое знакомство или подробная консультация: у каждого типа своя длительность.',
  },
  {
    icon: Clock,
    title: 'Найдите свободное время',
    text: 'Календарь показывает свободные слоты на ближайшие 14 дней. Занятое время скрыто.',
  },
  {
    icon: CalendarCheck,
    title: 'Подтвердите бронирование',
    text: 'Укажите имя и email. Регистрация не нужна, время сразу закрепляется за вами.',
  },
]

export function HomePage() {
  return (
    <div className="flex flex-col gap-14">
      <section className="flex flex-col items-start gap-6 pt-6 sm:pt-12">
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Запись на звонок без переписки
        </h1>
        <p className="max-w-xl text-lg text-muted-foreground">
          Выберите удобное время в календаре владельца и забронируйте звонок за минуту. Одно и то же
          время нельзя занять дважды, поэтому накладок не будет.
        </p>
        <Button asChild size="lg">
          <Link to="/book">
            Записаться на звонок
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      </section>

      <section aria-labelledby="how-it-works" className="flex flex-col gap-6">
        <h2 id="how-it-works" className="text-xl font-semibold">
          Как это работает
        </h2>
        <ol aria-label="Как это работает" className="grid gap-4 sm:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }, index) => (
            <li key={title} className="flex flex-col gap-3 rounded-xl border bg-card p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="text-sm text-muted-foreground">Шаг {index + 1}</span>
              </div>
              <h3 className="font-medium">{title}</h3>
              <p className="text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
