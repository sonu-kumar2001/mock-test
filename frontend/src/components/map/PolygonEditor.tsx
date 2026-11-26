import { CircleMarker, Polygon, Polyline, useMapEvents } from 'react-leaflet'
import { MapOverlay } from './MapOverlay'
import type { Coordinate } from '../../types/coordinate'
import {
  closeRing,
  hasThreeDistinctVertices,
  toLeafletPair,
} from '../../lib/coordinates'
import { Button } from '../actions/Button'
export function PolygonEditor({
  vertices,
  mode,
  onVerticesChange,
  onModeChange,
  enabled = true,
  controls = true,
}: {
  enabled?: boolean
  controls?: boolean
  vertices: readonly Coordinate[]
  mode: 'drawing' | 'preview'
  onVerticesChange: (vertices: Coordinate[]) => void
  onModeChange: (mode: 'drawing' | 'preview') => void
}) {
  useMapEvents({
    click: ({ latlng }) => {
      if (enabled && mode === 'drawing')
        onVerticesChange([
          ...vertices,
          { latitude: latlng.lat, longitude: latlng.lng },
        ])
    },
  })
  const positions = vertices.map(toLeafletPair)
  return (
    <>
      {mode === 'preview' ? (
        <Polygon positions={positions} />
      ) : (
        <Polyline positions={positions} />
      )}
      {mode === 'drawing' &&
        vertices.map((vertex, index) => (
          <CircleMarker key={index} center={toLeafletPair(vertex)} radius={4} />
        ))}
      {controls && (
        <MapOverlay
          className="polygon-editor"
          role="group"
          aria-label="Polygon drawing"
        >
          <span className="polygon-editor__hint">
            {mode === 'drawing'
              ? 'Click to add vertices, or enter coordinates in the form.'
              : 'Polygon preview. Submit the form to save.'}
          </span>
          <Button
            variant="secondary"
            disabled={
              !enabled ||
              mode === 'preview' ||
              !hasThreeDistinctVertices(vertices)
            }
            onClick={() => {
              onVerticesChange(closeRing(vertices))
              onModeChange('preview')
            }}
          >
            Finish polygon
          </Button>
          <Button
            variant="secondary"
            disabled={!enabled || vertices.length === 0}
            onClick={() => {
              onVerticesChange([])
              onModeChange('drawing')
            }}
          >
            Reset polygon
          </Button>
        </MapOverlay>
      )}
    </>
  )
}
