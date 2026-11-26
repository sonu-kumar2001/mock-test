import {
  registeredVehicleSchema,
  type VehicleRegistration,
} from '../schemas/registration'
import type { ApiDependencies } from '../../../lib/http/context'
import { vehiclesResponseSchema } from '../schemas/vehicle'
export const vehicleKeys = { all: ['vehicles'] as const }
export async function listVehicles(
  request: ApiDependencies['request'],
  signal: AbortSignal,
) {
  const response = await request('/vehicles', vehiclesResponseSchema, {
    signal,
  })
  return response.vehicles.map((vehicle) => ({
    id: vehicle.id,
    vehicleNumber: vehicle.vehicle_number,
    driverName: vehicle.driver_name,
    vehicleType: vehicle.vehicle_type,
    phone: vehicle.phone,
    status: vehicle.status,
    createdAt: vehicle.created_at,
  }))
}
export type Vehicle = Awaited<ReturnType<typeof listVehicles>>[number]

export function registerVehicle(
  request: ApiDependencies['request'],
  draft: VehicleRegistration,
) {
  return request('/vehicles', registeredVehicleSchema, {
    method: 'POST',
    body: {
      vehicle_number: draft.vehicleNumber,
      driver_name: draft.driverName,
      vehicle_type: draft.vehicleType,
      phone: draft.phone,
    },
  })
}
