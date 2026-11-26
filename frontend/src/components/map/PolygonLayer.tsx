import { useRef } from 'react'
import { Polygon, Tooltip } from 'react-leaflet'
import type { Polygon as LeafletPolygon } from 'leaflet'
import { toLeafletPair } from '../../lib/coordinates'
import type { Coordinate } from '../../types/coordinate'
import { useLayerSelection } from './useLayerSelection'
export function PolygonLayer({
  vertices,
  label,
  color = '#1b3b8a',
  selected = false,
  interactive = true,
  onSelect,
}: {
  vertices: readonly Coordinate[]
  label: string
  color?: string
  selected?: boolean
  interactive?: boolean
  onSelect?: () => void
}) {
  const ref = useRef<LeafletPolygon>(null)
  useLayerSelection(ref, label, onSelect, selected)
  return (
    <Polygon
      ref={ref}
      positions={vertices.map(toLeafletPair)}
      interactive={interactive}
      bubblingMouseEvents={false}
      pathOptions={{
        color,
        weight: selected ? 3 : 2,
        fillOpacity: selected ? 0.22 : 0.12,
      }}
      eventHandlers={onSelect ? { click: onSelect } : {}}
    >
      <Tooltip>{label}</Tooltip>
    </Polygon>
  )
}
