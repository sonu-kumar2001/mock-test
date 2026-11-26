import {
  localDateTimeToTimestamp,
  toLocalDateTime,
} from '../../../lib/date-time'
export function appliedDateBound(entered: string, original: string | null) {
  if (!entered) return null
  const timestamp = localDateTimeToTimestamp(entered)
  if (
    original &&
    timestamp === localDateTimeToTimestamp(toLocalDateTime(original))
  )
    return original
  return timestamp
}
