import { z } from 'zod'
import { timeNsSchema, timestampSchema } from '../../../lib/http/wire-schemas'
export const vehiclesResponseSchema = z.object({
  vehicles: z.array(
    z.object({
      id: z.string().min(1),
      vehicle_number: z.string(),
      driver_name: z.string(),
      vehicle_type: z.string(),
      phone: z.string(),
      status: z.literal('active'),
      created_at: timestampSchema,
    }),
  ),
  time_ns: timeNsSchema,
})
