import { BaseMap } from '../../../components/map/BaseMap'
import { LocationPicker } from '../../../components/map/LocationPicker'
import { VehicleMarker } from '../../../components/map/VehicleMarker'
import { PolygonLayer } from '../../../components/map/PolygonLayer'
import { Button } from '../../../components/actions/Button'
import { InlineNotice } from '../../../components/feedback/Feedback'
import { categoryPresentation } from '../../geofences'
import type { Coordinate } from '../../../types/coordinate'
import type { LocationBoundaries } from '../types/location-editor'
export default function LocationMap({
  center,
  viewRevision,
  mapConfig,
  coordinate,
  currentCoordinate,
  currentMembershipIds,
  enabled,
  onChange,
  onCenter,
  zones,
  zonesLoading,
  zonesError,
}: LocationBoundaries & {
  center: Coordinate
  viewRevision: number
  mapConfig: { tileUrl: string; attribution: string }
  coordinate: Coordinate | null
  currentCoordinate: Coordinate | null
  currentMembershipIds: readonly string[]
  enabled: boolean
  onChange: (point: Coordinate) => void
  onCenter: (point: Coordinate) => void
}) {
  const fitCoordinates = [currentCoordinate, coordinate].filter(
    (point): point is Coordinate => point !== null,
  )
  return (
    <section className="location-map" aria-label="Location map workspace">
      <div className="location-map__controls">
        <Button
          variant="secondary"
          disabled={!currentCoordinate}
          onClick={() => {
            if (currentCoordinate) onCenter(currentCoordinate)
          }}
        >
          Center on current position
        </Button>
        <Button
          variant="secondary"
          disabled={!coordinate}
          onClick={() => {
            if (coordinate) onCenter(coordinate)
          }}
        >
          Center on draft
        </Button>
      </div>
      <BaseMap
        searchable
        center={center}
        zoom={14}
        viewRevision={viewRevision}
        {...mapConfig}
        label="Location picker"
        fitCoordinates={fitCoordinates}
      >
        {zones.map((zone) => (
          <PolygonLayer
            key={zone.id}
            vertices={zone.vertices}
            label={`${zone.name} · ${categoryPresentation[zone.category].label}`}
            color={categoryPresentation[zone.category].color}
            selected={currentMembershipIds.includes(zone.id)}
            interactive={false}
          />
        ))}
        {currentCoordinate && (
          <VehicleMarker
            coordinate={currentCoordinate}
            label="Current recorded position"
          />
        )}
        <LocationPicker
          value={coordinate}
          onChange={onChange}
          enabled={enabled}
          label="Draft location, not saved"
          color="#a56500"
        />
      </BaseMap>
      <div className="location-map__legend">
        <span>
          <i className="location-map__current" aria-hidden="true" />
          Recorded position
        </span>
        <span>
          <i className="location-map__draft" aria-hidden="true" />
          Unsaved draft
        </span>
      </div>
      <p className="location-map__hint">
        {enabled
          ? 'Click to choose draft coordinates. Save explicitly to record them.'
          : 'Map picking is paused. Use map controls to inspect boundaries.'}{' '}
        Polygon outlines show saved boundaries, not predicted draft memberships.
      </p>
      {zonesLoading && <p role="status">Loading saved boundaries…</p>}
      {zonesError && (
        <InlineNotice tone="warning">
          Saved boundaries could not refresh.{' '}
          {zones.length
            ? 'Showing the last successful boundaries.'
            : 'No absence of zones is assumed.'}{' '}
          Coordinate entry remains available.
        </InlineNotice>
      )}
    </section>
  )
}
