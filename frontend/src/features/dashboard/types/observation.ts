import type { Vehicle } from '../../vehicles'
import type { CurrentPosition } from '../../tracking'
export type VehicleObservation = {
  vehicle: Vehicle
  position: CurrentPosition | undefined
  state: 'loading' | 'unavailable' | 'unlocated' | 'located' | 'stale'
  lastReadAt: number
}
