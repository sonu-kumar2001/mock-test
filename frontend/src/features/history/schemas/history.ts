import { z } from 'zod'
import {
  latitudeSchema,
  longitudeSchema,
  timeNsSchema,
  timestampSchema,
} from '../../../lib/http/wire-schemas'
export const historyResponseSchema = z.object({
  violations: z.array(
    z.object({
      id: z.string(),
      vehicle_id: z.string(),
      vehicle_number: z.string(),
      geofence_id: z.string(),
      geofence_name: z.string(),
      event_type: z.enum(['entry', 'exit']),
      latitude: latitudeSchema,
      longitude: longitudeSchema,
      timestamp: timestampSchema,
    }),
  ),
  total_count: z.number().int().nonnegative(),
  time_ns: timeNsSchema,
})
