import { z } from 'zod'
import {
  latitudeSchema,
  longitudeSchema,
  timeNsSchema,
  timestampSchema,
} from '../../../lib/http/wire-schemas'
import { categorySchema } from '../../geofences'
import { localDateTimeToTimestamp } from '../../../lib/date-time'
export const currentLocationSchema = z.object({
  vehicle_id: z.string().min(1),
  vehicle_number: z.string(),
  current_location: z
    .object({
      latitude: latitudeSchema,
      longitude: longitudeSchema,
      timestamp: timestampSchema,
    })
    .nullable(),
  current_geofences: z.array(
    z.object({
      geofence_id: z.string(),
      geofence_name: z.string(),
      category: categorySchema,
    }),
  ),
  time_ns: timeNsSchema,
})
export const acceptedLocationSchema = z.object({
  vehicle_id: z.string(),
  location_updated: z.literal(true),
  current_geofences: z.array(
    z.object({
      geofence_id: z.string(),
      geofence_name: z.string(),
      status: z.literal('inside'),
    }),
  ),
  time_ns: timeNsSchema,
})
export const locationDraftSchema = z.object({
  vehicleId: z
    .string()
    .trim()
    .min(1, 'Choose a vehicle')
    .refine((value) => !value.includes('\0'), 'Invalid vehicle ID'),
  latitude: z
    .string()
    .trim()
    .min(1, 'Enter a latitude')
    .refine(
      (value) => latitudeSchema.safeParse(Number(value)).success,
      'Latitude must be between -90 and 90',
    ),
  longitude: z
    .string()
    .trim()
    .min(1, 'Enter a longitude')
    .refine(
      (value) => longitudeSchema.safeParse(Number(value)).success,
      'Longitude must be between -180 and 180',
    ),
  timestamp: timestampSchema,
})
export type LocationDraft = z.infer<typeof locationDraftSchema>
export const locationFormDraftSchema = locationDraftSchema
  .omit({ timestamp: true })
  .extend({
    timestampLocal: z
      .string()
      .min(1, 'Choose a date and time')
      .refine(
        (value) => localDateTimeToTimestamp(value) !== null,
        'Choose a valid date and time in the displayed timezone.',
      ),
  })
export type LocationFormDraft = z.infer<typeof locationFormDraftSchema>
