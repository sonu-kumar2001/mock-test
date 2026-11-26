import type { Coordinate } from '../../../types/coordinate'
export type GeofenceMapVehicle = {
  id: string
  vehicleNumber: string
  driverName: string
  coordinate: Coordinate
  recordedAt: string
  stale: boolean
}
export type GeofenceMapFleet = {
  vehicles: readonly GeofenceMapVehicle[]
  loading: boolean
  error: string | null
  pending: number
  unavailable: number
  unlocated: number
}
