import { useLayerSelection } from './useLayerSelection'
import { useRef } from 'react'
import { CircleMarker, Tooltip } from 'react-leaflet'
import type { CircleMarker as LeafletCircleMarker } from 'leaflet'
import type { Coordinate } from '../../types/coordinate'
import { toLeafletPair } from '../../lib/coordinates'

export function VehicleMarker({
  coordinate,
  label,
  selected = false,
  onSelect,
}: {
  coordinate: Coordinate
  label: string
  selected?: boolean
  onSelect?: () => void
}) {
  const ref = useRef<LeafletCircleMarker>(null)
  useLayerSelection(ref, label, onSelect, selected)
  // Passive markers keep map input working; selectable markers consume their own click.
  return (
    <CircleMarker
      ref={ref}
      center={toLeafletPair(coordinate)}
      radius={selected ? 9 : 6}
      bubblingMouseEvents={!onSelect}
      pathOptions={{
        color: '#fff',
        weight: 2,
        fillColor: '#1b3b8a',
        fillOpacity: 1,
      }}
      eventHandlers={onSelect ? { click: onSelect } : {}}
    >
      {/* Leaflet fixes tooltip permanence at creation; only the tooltip needs remounting. */}
      <Tooltip key={selected ? 'selected' : 'idle'} permanent={selected}>
        {label}
      </Tooltip>
    </CircleMarker>
  )
}
