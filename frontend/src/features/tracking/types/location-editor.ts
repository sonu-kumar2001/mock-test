import type { Coordinate } from '../../../types/coordinate'
import type { Vehicle } from '../../vehicles'
import type { Geofence } from '../../geofences'
export type LocationEditorRequest = {
  vehicles: readonly Vehicle[]
  selectedVehicleId: string | null
  initialCoordinate: Coordinate | null
  mapConfig: { tileUrl: string; attribution: string }
  onClose: () => void
  onAccepted: (id: string) => void
}
export type LocationBoundaries = {
  zones: readonly Geofence[]
  zonesLoading: boolean
  zonesError: string | null
}
export type CurrentLocationState =
  'none' | 'loading' | 'unavailable' | 'current' | 'stale'
