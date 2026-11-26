import { z } from 'zod'
import { timeNsSchema } from '../../../lib/http/wire-schemas'
const requiredText = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter ${label}`)
    .refine(
      (value) => !value.includes('\0'),
      'Remove the unsupported null character',
    )
export const vehicleRegistrationSchema = z.object({
  vehicleNumber: requiredText('a vehicle number'),
  driverName: requiredText('a driver name'),
  vehicleType: requiredText('a vehicle type'),
  phone: requiredText('a phone number'),
})
export const registeredVehicleSchema = z.object({
  id: z.string().min(1),
  vehicle_number: z.string(),
  status: z.literal('active'),
  time_ns: timeNsSchema,
})
export type VehicleRegistration = z.infer<typeof vehicleRegistrationSchema>
