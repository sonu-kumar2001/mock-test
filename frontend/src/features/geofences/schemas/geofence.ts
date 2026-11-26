import { z } from 'zod'
import {
  latitudeSchema,
  longitudeSchema,
  timeNsSchema,
  timestampSchema,
} from '../../../lib/http/wire-schemas'
export const categorySchema = z.enum([
  'delivery_zone',
  'restricted_zone',
  'toll_zone',
  'customer_area',
])
export type GeofenceCategory = z.infer<typeof categorySchema>
const coordinatesSchema = z
  .array(z.tuple([latitudeSchema, longitudeSchema]))
  .min(4)
  .refine((ring) => {
    const first = ring[0],
      last = ring[ring.length - 1]
    return (
      first &&
      last &&
      first[0] === last[0] &&
      first[1] === last[1] &&
      new Set(ring.map(([lat, lng]) => `${lat},${lng}`)).size >= 3
    )
  }, 'Expected a closed polygon with three distinct vertices')
export const geofencesResponseSchema = z.object({
  geofences: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string(),
      description: z.string(),
      category: categorySchema,
      coordinates: coordinatesSchema,
      created_at: timestampSchema,
    }),
  ),
  time_ns: timeNsSchema,
})
