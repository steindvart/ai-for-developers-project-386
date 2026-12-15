import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query'
import { CalendarCheck, CircleAlert, Loader2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import type { Booking, NewBooking, Slot } from '@/api/generated'
import {
  createBookingMutation,
  listBookingsQueryKey,
  listEventTypeSlotsQueryKey,
} from '@/api/generated/@tanstack/react-query.gen'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { dayKey, formatDay, formatTimeRange } from '@/lib/owner-time'
import { fieldErrorsFor, isProblem, useFieldErrors } from '@/lib/problem'

type FieldName = 'guestName' | 'guestEmail'

// The server explains errors for developers; the guest reads what each field expects.
const invalidFieldMessages: Record<FieldName, string> = {
  guestName: 'Введите имя, до 100 символов.',
  guestEmail: 'Введите email в виде name@example.com.',
}
const slotGoneMessages: Record<string, string> = {
  slot_taken: 'Это время уже заняли, выберите другое',
  slot_unavailable: 'Это время уже недоступно, выберите другое',
}
const failedMessage = 'Не удалось забронировать время. Попробуйте ещё раз.'

type BookingFormProps = {
  eventTypeId: string
  /** The chosen slot; without it the form keeps its values but cannot be sent. */
  slot: Slot | null
  /** The owner time zone: the chosen slot renders in it. */
  timeZone: string
  onBooked: (booking: Booking) => void
  /** The chosen slot can no longer be booked; the guest has to pick another. */
  onSlotGone: () => void
}

/** The guest's name and email for booking the chosen slot. */
export function BookingForm({
  eventTypeId,
  slot,
  timeZone,
  onBooked,
  onSlotGone,
}: BookingFormProps) {
  const queryClient = useQueryClient()
  const { errors, setErrors, clearError } = useFieldErrors<FieldName>()
  const [formError, setFormError] = useState<string | null>(null)
  const [slotGone, setSlotGone] = useState<string | null>(null)
  const mutation = useMutation({
    ...createBookingMutation(),
    // Whatever the answer, the free time may have changed; a new booking
    // also joins the owner's upcoming list.
    onSettled: () =>
      Promise.all([
        invalidateAllSlots(queryClient),
        queryClient.invalidateQueries({ queryKey: listBookingsQueryKey() }),
      ]),
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!slot) {
      return
    }
    const data = new FormData(event.currentTarget)
    const body: NewBooking = {
      eventTypeId,
      startAt: slot.startAt,
      guestName: String(data.get('guestName')).trim(),
      guestEmail: String(data.get('guestEmail')).trim(),
    }
    setErrors({})
    setFormError(null)
    setSlotGone(null)
    mutation.mutate(
      { body },
      {
        onSuccess: onBooked,
        onError: (error) => {
          if (isProblem(error) && Object.hasOwn(slotGoneMessages, error.code)) {
            setSlotGone(slotGoneMessages[error.code])
            onSlotGone()
            return
          }
          const fieldErrors = fieldErrorsFor(error, invalidFieldMessages)
          setErrors(fieldErrors)
          if (Object.keys(fieldErrors).length === 0) {
            setFormError(failedMessage)
          }
        },
      },
    )
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-label="Бронирование"
      className="@container flex flex-col gap-5"
    >
      <div className="flex flex-col gap-1">
        <h3 className="font-medium">Ваши данные</h3>
        <p className="text-sm text-muted-foreground">
          Регистрация не нужна: достаточно имени и email.
        </p>
      </div>

      {slot ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-lg bg-muted px-4 py-3 text-sm font-medium"
        >
          <CalendarCheck className="size-4 shrink-0 text-primary" aria-hidden />
          Выбрано: {formatDay(dayKey(slot.startAt, timeZone), 'medium')},{' '}
          {formatTimeRange(slot.startAt, slot.endAt, timeZone)}
        </p>
      ) : null}
      {/* The lost slot is no longer news once the guest has picked another. */}
      {!slot && slotGone && <Alert>{slotGone}</Alert>}

      <FieldGroup className="@md:grid @md:grid-cols-2 @md:items-start">
        <Field data-invalid={Boolean(errors.guestName)}>
          <FieldLabel htmlFor="guest-name">Имя</FieldLabel>
          <Input
            id="guest-name"
            name="guestName"
            placeholder="Анна Петрова"
            autoComplete="name"
            aria-invalid={Boolean(errors.guestName)}
            aria-describedby={errors.guestName ? 'guest-name-error' : undefined}
            onChange={() => clearError('guestName')}
          />
          <FieldError id="guest-name-error">{errors.guestName}</FieldError>
        </Field>

        <Field data-invalid={Boolean(errors.guestEmail)}>
          <FieldLabel htmlFor="guest-email">Email</FieldLabel>
          <Input
            id="guest-email"
            name="guestEmail"
            type="email"
            placeholder="anna@example.com"
            autoComplete="email"
            spellCheck={false}
            aria-invalid={Boolean(errors.guestEmail)}
            aria-describedby={errors.guestEmail ? 'guest-email-error' : undefined}
            onChange={() => clearError('guestEmail')}
          />
          <FieldError id="guest-email-error">{errors.guestEmail}</FieldError>
        </Field>
      </FieldGroup>

      {formError && <Alert>{formError}</Alert>}

      <Button type="submit" size="lg" disabled={!slot || mutation.isPending}>
        {mutation.isPending && <Loader2 className="animate-spin" aria-hidden />}
        Забронировать
      </Button>
    </form>
  )
}

function Alert({ children }: { children: string }) {
  return (
    <p
      role="alert"
      className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
    >
      <CircleAlert className="size-4 shrink-0" aria-hidden />
      {children}
    </p>
  )
}

// Booked time leaves the free slots of every event type, not only this one:
// the slots key without a path matches the slots of each event type.
function invalidateAllSlots(queryClient: QueryClient) {
  const [{ path: _path, ...anyEventType }] = listEventTypeSlotsQueryKey({ path: { id: '' } })
  return queryClient.invalidateQueries({ queryKey: [anyEventType] })
}
