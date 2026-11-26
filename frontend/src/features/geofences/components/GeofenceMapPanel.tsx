import { lazy, Suspense, type ComponentProps } from 'react'
import {
  InlineNotice,
  LoadingSkeleton,
} from '../../../components/feedback/Feedback'
import { categoryPresentation } from '../data/categories'
import type { GeofenceMapFleet } from '../types/map-fleet'
import type MapComponent from './GeofenceMap'
import '../styles/geofence-map.scss'
const GeofenceMap = lazy(() => import('./GeofenceMap'))
type Props = ComponentProps<typeof MapComponent>
export function GeofenceMapPanel({
  fleet,
  ...props
}: Omit<Props, 'vehicles'> & { fleet: GeofenceMapFleet }) {
  const stale = fleet.vehicles.filter((vehicle) => vehicle.stale).length
  return (
    <section
      className="geofence-map-panel"
      aria-label="Zone boundaries and fleet"
    >
      <div className="geofence-map-panel__heading">
        <h2>
          {props.draft ? 'Define the boundary' : 'Boundaries and vehicles'}
        </h2>
        <span>{fleet.vehicles.length} located vehicles</span>
      </div>
      {props.draft && (
        <p className="geofence-map-panel__instruction">
          {props.draft.enabled
            ? 'Click the map to add a point. Preview the boundary, then save when ready.'
            : 'Use the coordinate form to adjust points. Map navigation remains available.'}
        </p>
      )}
      <Suspense
        fallback={<LoadingSkeleton label="Loading geofence map" rows={6} />}
      >
        <GeofenceMap {...props} vehicles={fleet.vehicles} />
      </Suspense>
      <div
        className="geofence-map-panel__legend"
        aria-label="Zone category legend"
      >
        {Object.entries(categoryPresentation).map(([key, item]) => (
          <span key={key}>
            <i style={{ background: item.color }} aria-hidden="true" />
            {item.label}
          </span>
        ))}
      </div>
      <p className="geofence-map-panel__status">
        Positions refresh every 5 seconds while active. {fleet.unlocated}{' '}
        vehicles have no location. {fleet.pending} positions loading. Times:{' '}
        {Intl.DateTimeFormat().resolvedOptions().timeZone}.
      </p>
      {fleet.loading && (
        <LoadingSkeleton label="Loading vehicle registry" rows={1} />
      )}
      {fleet.error && (
        <InlineNotice tone="warning">
          Vehicle registry could not refresh: {fleet.error}. Zone management
          remains available.
        </InlineNotice>
      )}
      {(fleet.unavailable > 0 || stale > 0) && (
        <InlineNotice tone="warning">
          {fleet.unavailable} positions unavailable; {stale} last-known
          positions shown as stale.
        </InlineNotice>
      )}
    </section>
  )
}
