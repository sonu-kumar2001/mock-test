import { useMap } from 'react-leaflet'
import { MapOverlay } from './MapOverlay'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import { IconButton } from '../actions/Button'
import { toLeafletPair } from '../../lib/coordinates'
import type { Coordinate } from '../../types/coordinate'
export function MapControls({
  fitCoordinates = [],
}: {
  fitCoordinates?: readonly Coordinate[]
}) {
  const map = useMap()
  return (
    <MapOverlay className="map-controls" role="group" aria-label="Map controls">
      <IconButton
        label="Zoom in"
        variant="secondary"
        onClick={() => map.zoomIn()}
      >
        <Plus aria-hidden="true" />
      </IconButton>
      <IconButton
        label="Zoom out"
        variant="secondary"
        onClick={() => map.zoomOut()}
      >
        <Minus aria-hidden="true" />
      </IconButton>
      {fitCoordinates.length > 0 && (
        <IconButton
          label="Fit locations"
          variant="secondary"
          onClick={() =>
            map.fitBounds(fitCoordinates.map(toLeafletPair), {
              padding: [32, 32],
              maxZoom: 16,
              animate: false,
            })
          }
        >
          <LocateFixed aria-hidden="true" />
        </IconButton>
      )}
    </MapOverlay>
  )
}
