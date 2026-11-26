import { useEffect, useRef } from 'react'
import { useMap } from 'react-leaflet'
import { BaseMap } from '../../../components/map/BaseMap'
import { PolygonLayer } from '../../../components/map/PolygonLayer'
import { VehicleMarker } from '../../../components/map/VehicleMarker'
import { useMapSelectionRestore } from '../../../components/map/useMapSelectionRestore'
import { indiaMapView } from '../../../components/map/default-view'
import { toLeafletPair } from '../../../lib/coordinates'
import { categoryPresentation, type Geofence } from '../../geofences'
import type { VehicleObservation } from '../types/observation'
function FleetViewport({
  rows,
  selectedId,
  viewRevision,
}: {
  rows: readonly VehicleObservation[]
  selectedId: string | null
  viewRevision: number
}) {
  const map = useMap(),
    lastSelection = useRef('')
  useMapSelectionRestore(selectedId !== null)
  useEffect(() => {
    if (selectedId !== null) {
      const selectionKey = `${selectedId}:${viewRevision}`
      if (lastSelection.current === selectionKey) return
      lastSelection.current = selectionKey
      const location = rows.find((row) => row.vehicle.id === selectedId)
        ?.position?.location
      if (location) {
        map.stop()
        map.setView(toLeafletPair(location.coordinate), 12, { animate: false })
      }
      return
    }
    lastSelection.current = ''
  }, [map, rows, selectedId, viewRevision])
  return null
}
export default function DashboardMap({
  rows,
  zones,
  selectedId,
  onSelect,
  onClearSelection,
  viewRevision,
  mapConfig,
}: {
  rows: readonly VehicleObservation[]
  zones: readonly Geofence[]
  selectedId: string | null
  onSelect: (id: string) => void
  onClearSelection: () => void
  viewRevision: number
  mapConfig: { tileUrl: string; attribution: string }
}) {
  const located = rows.filter((row) => row.position?.location)
  const coordinates = located.flatMap((row) =>
    row.position?.location ? [row.position.location.coordinate] : [],
  )
  return (
    <BaseMap
      searchable
      {...indiaMapView}
      {...mapConfig}
      fitCoordinates={coordinates}
      onBackgroundClick={onClearSelection}
    >
      <FleetViewport
        rows={rows}
        selectedId={selectedId}
        viewRevision={viewRevision}
      />
      {zones.map((zone) => (
        <PolygonLayer
          key={zone.id}
          vertices={zone.vertices}
          interactive={false}
          label={`${zone.name} · ${categoryPresentation[zone.category].label}`}
          color={categoryPresentation[zone.category].color}
        />
      ))}
      {located.map(
        (row) =>
          row.position?.location && (
            <VehicleMarker
              key={row.vehicle.id}
              coordinate={row.position.location.coordinate}
              label={`${row.vehicle.vehicleNumber}${row.state === 'stale' ? ' · Stale' : ''}`}
              selected={row.vehicle.id === selectedId}
              onSelect={() => onSelect(row.vehicle.id)}
            />
          ),
      )}
    </BaseMap>
  )
}
