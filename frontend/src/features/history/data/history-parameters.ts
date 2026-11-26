import { z } from 'zod'
import { timestampSchema } from '../../../lib/http/wire-schemas'
import type { HistoryParameters } from '../types/history'
export const defaultHistoryParameters: HistoryParameters = {
  vehicleId: null,
  geofenceId: null,
  startDate: null,
  endDate: null,
  limit: 50,
  offset: 0,
}
const optionalId = z
  .string()
  .trim()
  .min(1)
  .refine((value) => !value.includes('\0'))
  .nullable()
const parametersSchema = z
  .object({
    vehicleId: optionalId,
    geofenceId: optionalId,
    startDate: timestampSchema.nullable(),
    endDate: timestampSchema.nullable(),
    limit: z.number().int().min(1).max(500),
    offset: z.number().int().nonnegative().refine(Number.isSafeInteger),
  })
  .superRefine((value, context) => {
    if (
      value.startDate &&
      value.endDate &&
      timestampMicroseconds(value.startDate) >
        timestampMicroseconds(value.endDate)
    )
      context.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'End date must not be before start date.',
      })
  })
// Match backend microsecond comparison without rounding sub-millisecond URL bounds.
export function timestampMicroseconds(value: string) {
  const fraction = /\.(\d+)/.exec(value)?.[1] ?? ''
  return (
    BigInt(Date.parse(value)) * 1000n +
    BigInt(fraction.padEnd(6, '0').slice(3, 6))
  )
}
const parameterNames = [
  'vehicle_id',
  'geofence_id',
  'start_date',
  'end_date',
  'limit',
  'offset',
]
export function parseHistoryParameters(
  search: URLSearchParams,
):
  | { parameters: HistoryParameters; error: null }
  | { parameters: null; error: string } {
  for (const name of search.keys()) {
    if (!parameterNames.includes(name) || search.getAll(name).length !== 1)
      return {
        parameters: null,
        error:
          'History links accept each supported filter only once. Reset the filters to continue.',
      }
  }
  const integer = (name: string, fallback: number) => {
    const value = search.get(name)
    return value === null ? fallback : /^\d+$/.test(value) ? Number(value) : NaN
  }
  const result = parametersSchema.safeParse({
    vehicleId: search.get('vehicle_id'),
    geofenceId: search.get('geofence_id'),
    startDate: search.get('start_date'),
    endDate: search.get('end_date'),
    limit: integer('limit', 50),
    offset: integer('offset', 0),
  })
  if (!result.success)
    return {
      parameters: null,
      error:
        'Use nonempty IDs, timezone-bearing dates in order, 1–500 rows, and a nonnegative offset within the browser’s safe integer range. Reset the filters to continue.',
    }
  return { parameters: result.data, error: null }
}
export function historySearchParameters(value: HistoryParameters) {
  const result = new URLSearchParams()
  if (value.vehicleId) result.set('vehicle_id', value.vehicleId)
  if (value.geofenceId) result.set('geofence_id', value.geofenceId)
  if (value.startDate) result.set('start_date', value.startDate)
  if (value.endDate) result.set('end_date', value.endDate)
  result.set('limit', String(value.limit))
  result.set('offset', String(value.offset))
  return result
}
export function lastHistoryOffset(totalCount: number, limit: number) {
  return totalCount === 0 ? 0 : Math.floor((totalCount - 1) / limit) * limit
}
