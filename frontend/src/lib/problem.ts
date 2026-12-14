import { useCallback, useState } from 'react'
import type { Problem } from '@/api/generated'

// Error answers of the API are `Problem` bodies; the SDK throws them as they are.

export function isProblem(error: unknown): error is Problem {
  return typeof error === 'object' && error !== null && 'code' in error
}

/** The requested event type does not exist. */
export function isEventTypeNotFound(error: unknown) {
  return isProblem(error) && error.code === 'event_type_not_found'
}

/** Messages of a form by field name, as the server names the fields. */
export type FieldErrors<Field extends string> = Partial<Record<Field, string>>

/**
 * Picks the form's message for each field the server rejected. The server
 * explains errors for developers; the user reads what each field expects.
 */
export function fieldErrorsFor<Field extends string>(
  error: unknown,
  messages: Record<Field, string>,
): FieldErrors<Field> {
  const errors: FieldErrors<Field> = {}
  if (!isProblem(error)) {
    return errors
  }
  for (const { field } of error.fieldErrors ?? []) {
    if (Object.hasOwn(messages, field)) {
      errors[field as Field] = messages[field as Field]
    }
  }
  return errors
}

/** Field errors of a form; `clearError` drops one once the user edits the field. */
export function useFieldErrors<Field extends string>() {
  const [errors, setErrors] = useState<FieldErrors<Field>>({})
  const clearError = useCallback((field: Field) => {
    setErrors((current) => (field in current ? { ...current, [field]: undefined } : current))
  }, [])
  return { errors, setErrors, clearError }
}
