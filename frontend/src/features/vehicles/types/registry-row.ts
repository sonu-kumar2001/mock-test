import type { Coordinate } from '../../../types/coordinate'
import type { Vehicle } from '../api/vehicles'
// Presentation input supplied by application integration; vehicles does not depend on tracking.
export type VehicleRegistryRow = {
  vehicle: Vehicle
  state: 'loading' | 'unavailable' | 'unlocated' | 'located' | 'stale'
  location: { coordinate: Coordinate; recordedAt: string } | null | undefined
  memberships: readonly { id: string; name: string; category: string }[]
  lastReadAt: number
}
