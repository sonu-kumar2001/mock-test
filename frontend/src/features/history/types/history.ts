import type { Coordinate } from '../../../types/coordinate'
export type HistoryParameters = {
  vehicleId: string | null
  geofenceId: string | null
  startDate: string | null
  endDate: string | null
  limit: number
  offset: number
}
export type HistoryFilters = Pick<
  HistoryParameters,
  'vehicleId' | 'geofenceId' | 'startDate' | 'endDate'
>
export type HistoryEvent = {
  id: string
  vehicleId: string
  vehicleNumber: string
  geofenceId: string
  geofenceName: string
  eventType: 'entry' | 'exit'
  coordinate: Coordinate
  timestamp: string
}
export type HistoryPageResult = { events: HistoryEvent[]; totalCount: number }
export type HistoryReferences = {
  vehicles: readonly { id: string; vehicleNumber: string }[]
  geofences: readonly { id: string; name: string }[]
  vehiclesLoading: boolean
  geofencesLoading: boolean
  vehiclesError: string | null
  geofencesError: string | null
  onRefresh: () => void
}
export type HistorySectionProps = {
  references: HistoryReferences
  mapConfig: { tileUrl: string; attribution: string }
}
