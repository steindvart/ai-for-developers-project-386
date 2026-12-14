const minutes = new Intl.NumberFormat('ru-RU', {
  style: 'unit',
  unit: 'minute',
  unitDisplay: 'short',
})

/** Formats a call length in minutes, for example `90 мин`. */
export function formatDuration(durationMinutes: number) {
  return minutes.format(durationMinutes)
}
