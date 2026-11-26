import { useEffect, useRef } from 'react'
import { useMap } from 'react-leaflet'
import { BaseMap } from '../../../components/map/BaseMap'
import { PolygonLayer } from '../../../components/map/PolygonLayer'
import { PolygonEditor } from '../../../components/map/PolygonEditor'
import { VehicleMarker } from '../../../components/map/VehicleMarker'
import { useMapSelectionRestore } from '../../../components/map/useMapSelectionRestore'
import { indiaMapView } from '../../../components/map/default-view'
import { toLeafletPair } from '../../../lib/coordinates'
import type { Coordinate } from '../../../types/coordinate'
import type { Geofence } from '../api/geofences'
import type { GeofenceMapVehicle } from '../types/map-fleet'
import { categoryPresentation } from '../data/categories'
export type GeofenceMapDraft = {
  vertices: readonly Coordinate[]
  mode: 'drawing' | 'preview'
  enabled: boolean
  onVerticesChange: (vertices: Coordinate[]) => void
  onModeChange: (mode: 'drawing' | 'preview') => void
}
function ZoneViewport({
  zones,
  selection,
}: Pick<Props, 'zones' | 'selection'>) {
  const map = useMap(),
    lastSelection = useRef('')
  useMapSelectionRestore(selection.id !== null)
  useEffect(() => {
    if (selection.id !== null) {
      const zone = zones.find((item) => item.id === selection.id)
      const selectionKey = `${selection.id}:${selection.revision}`
      if (!zone || lastSelection.current === selectionKey) return
      lastSelection.current = selectionKey
      map.stop()
      map.fitBounds(zone.vertices.map(toLeafletPair), {
        padding: [32, 32],
        maxZoom: 16,
        animate: false,
      })
      return
    }
    lastSelection.current = ''
  }, [map, zones, selection.id, selection.revision])
  return null
}
function DraftViewport({ draft }: { draft: GeofenceMapDraft | undefined }) {
  const map = useMap(),
    lastPreview = useRef('')
  useEffect(() => {
    if (!draft || draft.mode !== 'preview') {
      lastPreview.current = ''
      return
    }
    const key = JSON.stringify(draft.vertices)
    if (lastPreview.current === key || draft.vertices.length < 3) return
    lastPreview.current = key
    map.fitBounds(draft.vertices.map(toLeafletPair), {
      padding: [40, 40],
      maxZoom: 16,
      animate: false,
    })
  }, [map, draft])
  return null
}
type Props = {
  zones: readonly Geofence[]
  vehicles: readonly GeofenceMapVehicle[]
  selection: { id: string | null; revision: number }
  selectedVehicleId: string | null
  onSelectVehicle: (id: string) => void
  onSelect: (id: string) => void
  onClearSelection: () => void
  mapConfig: { tileUrl: string; attribution: string }
  draft?: GeofenceMapDraft
}
export default function GeofenceMap({
  zones,
  vehicles,
  selection,
  selectedVehicleId,
  onSelectVehicle,
  onSelect,
  onClearSelection,
  mapConfig,
  draft,
}: Props) {
  const fitCoordinates = [
    ...zones.flatMap((zone) => zone.vertices),
    ...vehicles.map((vehicle) => vehicle.coordinate),
  ]
  return (
    <BaseMap
      searchable
      {...indiaMapView}
      {...mapConfig}
      label="Geofence map"
      fitCoordinates={fitCoordinates}
      {...(!draft ? { onBackgroundClick: onClearSelection } : {})}
    >
      <ZoneViewport zones={zones} selection={selection} />
      <DraftViewport draft={draft} />
      {zones.map((zone) => (
        <PolygonLayer
          key={zone.id}
          vertices={zone.vertices}
          label={`${zone.name} · ${categoryPresentation[zone.category].label}`}
          color={categoryPresentation[zone.category].color}
          selected={zone.id === selection.id}
          interactive={!draft}
          {...(!draft ? { onSelect: () => onSelect(zone.id) } : {})}
        />
      ))}
      {vehicles.map((vehicle) => (
        <VehicleMarker
          key={vehicle.id}
          coordinate={vehicle.coordinate}
          label={`${vehicle.vehicleNumber} · ${vehicle.driverName} · ${new Date(vehicle.recordedAt).toLocaleString()}${vehicle.stale ? ' · Stale' : ''}`}
          selected={vehicle.id === selectedVehicleId}
          {...(!draft ? { onSelect: () => onSelectVehicle(vehicle.id) } : {})}
        />
      ))}
      {draft && <PolygonEditor {...draft} controls={false} />}
    </BaseMap>
  )
}
