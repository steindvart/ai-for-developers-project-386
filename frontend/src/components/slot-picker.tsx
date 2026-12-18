import { useState } from 'react'
import type { EventTypeSlots, Slot, Weekday } from '@/api/generated'
import { Button } from '@/components/ui/button'
import { type DayKey, dayKey, formatDay, formatTime, weekdayOf, windowDays } from '@/lib/owner-time'
import { cn } from '@/lib/utils'

type SlotPickerProps = {
  slots: EventTypeSlots
  /** The owner time zone: days and times render in it. */
  timeZone: string
  workingDays: Weekday[]
  selectedSlot: Slot | null
  onSelectSlot: (slot: Slot) => void
}

/**
 * Days of the booking window and the free slots of the chosen day. Days
 * without slots are disabled; the first day with slots is chosen at first.
 */
export function SlotPicker({
  slots,
  timeZone,
  workingDays,
  selectedSlot,
  onSelectSlot,
}: SlotPickerProps) {
  const days = windowDays(slots.windowStart, slots.windowEnd, timeZone)
  const slotsByDay = groupByDay(slots.slots, timeZone)
  const firstDayWithSlots = days.find((day) => slotsByDay.has(day)) ?? null
  const [chosenDay, setChosenDay] = useState<DayKey | null>(null)
  const day = chosenDay && slotsByDay.has(chosenDay) ? chosenDay : firstDayWithSlots

  return (
    // A narrow card fits four days per row, so the dates stay readable on phones.
    <div className="@container flex flex-col gap-6">
      <div role="group" aria-label="Дни" className="grid grid-cols-4 gap-2 @md:grid-cols-7">
        {days.map((key) => {
          const isWorkingDay = workingDays.includes(weekdayOf(key))
          const isSelected = key === day
          return (
            <Button
              key={key}
              type="button"
              variant={isSelected ? 'default' : 'outline'}
              aria-label={formatDay(key, 'medium')}
              aria-pressed={isSelected}
              disabled={!slotsByDay.has(key)}
              onClick={() => setChosenDay(key)}
              className={cn(
                'h-auto flex-col gap-0.5 px-1 py-2 disabled:opacity-40',
                !isWorkingDay && 'border-dashed bg-transparent',
              )}
            >
              <span
                className={cn(
                  'text-[0.7rem] uppercase',
                  isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground',
                )}
              >
                {formatDay(key, 'short')}
              </span>
              <span className="text-sm font-medium">{formatDay(key, 'date')}</span>
            </Button>
          )
        })}
      </div>

      {day === null ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
          В ближайшие две недели свободного времени нет. Загляните позже.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          <h3 className="font-medium first-letter:uppercase">{formatDay(day, 'long')}</h3>
          <div
            role="group"
            aria-label="Свободное время"
            className="grid grid-cols-3 gap-2 sm:grid-cols-4"
          >
            {slotsByDay.get(day)?.map((slot) => {
              const isSelected = slot.startAt === selectedSlot?.startAt
              return (
                <Button
                  key={slot.startAt}
                  type="button"
                  variant={isSelected ? 'default' : 'outline'}
                  aria-pressed={isSelected}
                  onClick={() => onSelectSlot(slot)}
                  className="h-9 tabular-nums"
                >
                  {formatTime(slot.startAt, timeZone)}
                </Button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function groupByDay(slots: Slot[], timeZone: string) {
  const byDay = new Map<DayKey, Slot[]>()
  for (const slot of slots) {
    const key = dayKey(slot.startAt, timeZone)
    byDay.set(key, [...(byDay.get(key) ?? []), slot])
  }
  return byDay
}
