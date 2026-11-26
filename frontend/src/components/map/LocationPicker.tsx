import { CircleMarker, Tooltip, useMapEvents } from 'react-leaflet'
import type { Coordinate } from '../../types/coordinate'
import { toLeafletPair } from '../../lib/coordinates'
export function LocationPicker({
  value,
  onChange,
  enabled = true,
  label,
  color = '#1b3b8a',
}: {
  value: Coordinate | null
  onChange: (coordinate: Coordinate) => void
  enabled?: boolean
  label?: string
  color?: string
}) {
  useMapEvents({
    click: ({ latlng }) => {
      if (enabled) onChange({ latitude: latlng.lat, longitude: latlng.lng })
    },
  })
  return value ? (
    <CircleMarker
      center={toLeafletPair(value)}
      radius={8}
      pathOptions={{ color, fillOpacity: 0.4 }}
    >
      {label && <Tooltip>{label}</Tooltip>}
    </CircleMarker>
  ) : null
}
