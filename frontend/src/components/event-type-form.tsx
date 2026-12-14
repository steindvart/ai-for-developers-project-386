import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CircleCheck, Loader2, Plus } from 'lucide-react'
import { type FormEvent, useRef, useState } from 'react'
import type { EventType, Owner, Problem } from '@/api/generated'
import {
  createEventTypeMutation,
  listEventTypesQueryKey,
} from '@/api/generated/@tanstack/react-query.gen'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { formatDuration } from '@/lib/duration'

type FieldName = keyof EventType

const preferredDuration = 30

/** Durations the schedule rules allow, from the shortest on the slot step. */
function allowedDurations(owner: Owner) {
  const durations: number[] = []
  for (
    let minutes = owner.minEventTypeDurationMinutes;
    minutes <= owner.maxEventTypeDurationMinutes;
    minutes += owner.slotStepMinutes
  ) {
    durations.push(minutes)
  }
  return durations
}

// The server explains errors for developers; the owner reads what each field expects.
function invalidFieldMessages(owner: Owner): Record<FieldName, string> {
  return {
    id: 'Используйте строчные латинские буквы, цифры и дефисы между ними: от 3 до 50 символов.',
    title: 'Введите название до 100 символов.',
    description: 'Введите описание до 1000 символов.',
    durationMinutes: `Выберите длительность от ${owner.minEventTypeDurationMinutes} до ${owner.maxEventTypeDurationMinutes} минут, кратную ${owner.slotStepMinutes}.`,
  }
}
const takenIdMessage = 'Этот id уже занят. Выберите другой.'
const failedMessage = 'Не удалось создать тип встречи. Попробуйте ещё раз.'

type FieldErrors = Partial<Record<FieldName, string>>

type EventTypeFormProps = {
  /** The owner whose schedule rules bound the durations. */
  owner: Owner
}

export function EventTypeForm({ owner }: EventTypeFormProps) {
  const durations = allowedDurations(owner)
  const defaultDuration = durations.includes(preferredDuration) ? preferredDuration : durations[0]
  const queryClient = useQueryClient()
  const formRef = useRef<HTMLFormElement>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [createdTitle, setCreatedTitle] = useState<string | null>(null)

  const mutation = useMutation({
    ...createEventTypeMutation(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listEventTypesQueryKey() }),
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const body: EventType = {
      id: String(data.get('id')).trim(),
      title: String(data.get('title')).trim(),
      description: String(data.get('description')).trim(),
      durationMinutes: Number(data.get('durationMinutes')),
    }
    setErrors({})
    setFormError(null)
    setCreatedTitle(null)
    mutation.mutate(
      { body },
      {
        onSuccess: (created) => {
          formRef.current?.reset()
          setCreatedTitle(created.title)
        },
        onError: (error) => {
          const fieldErrors = fieldErrorsFor(error, invalidFieldMessages(owner))
          setErrors(fieldErrors)
          if (Object.keys(fieldErrors).length === 0) {
            setFormError(failedMessage)
          }
        },
      },
    )
  }

  function clearError(field: FieldName) {
    setErrors((current) => (field in current ? { ...current, [field]: undefined } : current))
  }

  return (
    <form ref={formRef} noValidate onSubmit={handleSubmit} aria-label="Новый тип встречи">
      <FieldGroup>
        <Field data-invalid={Boolean(errors.title)}>
          <FieldLabel htmlFor="event-type-title">Название</FieldLabel>
          <Input
            id="event-type-title"
            name="title"
            placeholder="Знакомство"
            autoComplete="off"
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'event-type-title-error' : undefined}
            onChange={() => clearError('title')}
          />
          <FieldError id="event-type-title-error">{errors.title}</FieldError>
        </Field>

        <Field data-invalid={Boolean(errors.id)}>
          <FieldLabel htmlFor="event-type-id">Id</FieldLabel>
          <Input
            id="event-type-id"
            name="id"
            placeholder="intro"
            autoComplete="off"
            spellCheck={false}
            className="font-mono"
            aria-invalid={Boolean(errors.id)}
            aria-describedby={
              errors.id ? 'event-type-id-error event-type-id-hint' : 'event-type-id-hint'
            }
            onChange={() => clearError('id')}
          />
          <FieldError id="event-type-id-error">{errors.id}</FieldError>
          <FieldDescription id="event-type-id-hint">
            Часть ссылки на запись, например <span className="font-mono">/book/intro</span>.
          </FieldDescription>
        </Field>

        <Field data-invalid={Boolean(errors.description)}>
          <FieldLabel htmlFor="event-type-description">Описание</FieldLabel>
          <Textarea
            id="event-type-description"
            name="description"
            rows={3}
            placeholder="О чём поговорим на звонке"
            aria-invalid={Boolean(errors.description)}
            aria-describedby={errors.description ? 'event-type-description-error' : undefined}
            onChange={() => clearError('description')}
          />
          <FieldError id="event-type-description-error">{errors.description}</FieldError>
        </Field>

        <Field data-invalid={Boolean(errors.durationMinutes)}>
          <FieldLabel htmlFor="event-type-duration">Длительность</FieldLabel>
          <NativeSelect
            id="event-type-duration"
            name="durationMinutes"
            defaultValue={defaultDuration}
            className="w-full"
            aria-invalid={Boolean(errors.durationMinutes)}
            aria-describedby={errors.durationMinutes ? 'event-type-duration-error' : undefined}
            onChange={() => clearError('durationMinutes')}
          >
            {durations.map((duration) => (
              <NativeSelectOption key={duration} value={duration}>
                {formatDuration(duration)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldError id="event-type-duration-error">{errors.durationMinutes}</FieldError>
        </Field>

        {formError && (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        )}
        {createdTitle && (
          <p
            role="status"
            className="flex items-center gap-2 rounded-lg bg-primary/10 px-3 py-2 text-sm text-primary"
          >
            <CircleCheck className="size-4 shrink-0" aria-hidden />
            Тип встречи «{createdTitle}» создан.
          </p>
        )}

        <Button type="submit" disabled={mutation.isPending} className="w-full">
          {mutation.isPending ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <Plus aria-hidden />
          )}
          Создать тип встречи
        </Button>
      </FieldGroup>
    </form>
  )
}

function fieldErrorsFor(error: unknown, messages: Record<FieldName, string>): FieldErrors {
  if (!isProblem(error)) {
    return {}
  }
  if (error.code === 'event_type_exists') {
    return { id: takenIdMessage }
  }
  const errors: FieldErrors = {}
  for (const { field } of error.fieldErrors ?? []) {
    if (field in messages) {
      errors[field as FieldName] = messages[field as FieldName]
    }
  }
  return errors
}

function isProblem(error: unknown): error is Problem {
  return typeof error === 'object' && error !== null && 'code' in error
}
