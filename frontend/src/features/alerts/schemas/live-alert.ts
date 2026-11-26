import { z } from 'zod'
import { categorySchema } from '../../geofences'
import {
  latitudeSchema,
  longitudeSchema,
  timestampSchema,
} from '../../../lib/http/wire-schemas'
export const liveAlertSchema = z.object({
  event_id: z.string().min(1),
  event_type: z.enum(['entry', 'exit']),
  timestamp: timestampSchema,
  vehicle: z.object({
    vehicle_id: z.string().min(1),
    vehicle_number: z.string(),
    driver_name: z.string(),
  }),
  geofence: z.object({
    geofence_id: z.string().min(1),
    geofence_name: z.string(),
    category: categorySchema,
  }),
  location: z.object({ latitude: latitudeSchema, longitude: longitudeSchema }),
})
export function parseLiveAlert(raw: unknown) {
  if (typeof raw !== 'string') return null
  let value: unknown
  try {
    value = JSON.parse(raw) as unknown
  } catch {
    return null
  }
  const result = liveAlertSchema.safeParse(value)
  if (!result.success) return null
  const message = result.data
  return {
    eventId: message.event_id,
    eventType: message.event_type,
    timestamp: message.timestamp,
    vehicleId: message.vehicle.vehicle_id,
    vehicleNumber: message.vehicle.vehicle_number,
    driverName: message.vehicle.driver_name,
    geofenceId: message.geofence.geofence_id,
    geofenceName: message.geofence.geofence_name,
    category: message.geofence.category,
    coordinate: message.location,
  }
}
export type LiveAlert = NonNullable<ReturnType<typeof parseLiveAlert>>
