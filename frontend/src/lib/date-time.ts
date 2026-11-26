const pad = (value: number, size = 2) => String(value).padStart(size, '0')

export function toLocalDateTime(timestamp: string | null) {
  if (!timestamp) return ''
  const value = new Date(timestamp)
  return `${pad(value.getFullYear(), 4)}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}.${pad(value.getMilliseconds(), 3)}`
}

export function normalizeLocalDateTime(value: string) {
  const match =
    /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(value)
  if (!match) return null
  return `${match[1]}:${match[2] ?? '00'}.${(match[3] ?? '').padEnd(3, '0')}`
}

export function localDateTimeToTimestamp(value: string) {
  const canonical = normalizeLocalDateTime(value)
  if (!canonical) return null
  const date = new Date(canonical)
  // Reject invalid calendar values and nonexistent local times at DST transitions.
  if (
    !Number.isFinite(date.getTime()) ||
    toLocalDateTime(date.toISOString()) !== canonical
  )
    return null
  return date.toISOString()
}
