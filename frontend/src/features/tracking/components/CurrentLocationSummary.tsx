import { Button } from '../../../components/actions/Button'
import {
  InlineNotice,
  LoadingSkeleton,
} from '../../../components/feedback/Feedback'
import { categoryPresentation } from '../../geofences'
import type { CurrentPosition } from '../api/tracking'
import type { CurrentLocationState } from '../types/location-editor'
import '../styles/current-location-summary.scss'
export function CurrentLocationSummary({
  position,
  state,
  lastReadAt,
  onRefresh,
}: {
  position: CurrentPosition | undefined
  state: CurrentLocationState
  lastReadAt: number
  onRefresh?: () => void
}) {
  if (state === 'none')
    return (
      <p className="current-location-summary__hint">
        Choose a vehicle to see its recorded position and geofences.
      </p>
    )
  return (
    <section
      className="current-location-summary"
      aria-label="Current recorded position"
    >
      <div className="current-location-summary__heading">
        <h3>Current recorded position</h3>
        {onRefresh && (
          <Button variant="ghost" onClick={onRefresh}>
            Refresh current position
          </Button>
        )}
      </div>
      {state === 'loading' && (
        <LoadingSkeleton label="Loading current position" rows={2} />
      )}
      {state === 'unavailable' && (
        <InlineNotice tone="warning">
          Current position could not be read. No membership is assumed; you can
          still enter a new sample.
        </InlineNotice>
      )}
      {state === 'stale' && (
        <InlineNotice tone="warning">
          Last-known data, read at {new Date(lastReadAt).toLocaleTimeString()}.
          Refresh is paused or failed.
        </InlineNotice>
      )}
      {position && !position.location && <p>No location recorded</p>}
      {position?.location && (
        <>
          <p className="font-mono">
            {position.location.coordinate.latitude},{' '}
            {position.location.coordinate.longitude}
          </p>
          <time dateTime={position.location.recordedAt}>
            {new Date(position.location.recordedAt).toLocaleString()} (
            {Intl.DateTimeFormat().resolvedOptions().timeZone})
          </time>
          <h3>Current geofences</h3>
          <p className="current-location-summary__hint">
            Membership from the latest recorded sample. Draft points have not
            been evaluated.
          </p>
          {position.memberships.length === 0 ? (
            <p>Outside all saved geofences</p>
          ) : (
            <ul>
              {position.memberships.map((zone) => (
                <li key={zone.geofenceId}>
                  <strong>{zone.geofenceName}</strong>
                  <span>
                    {categoryPresentation[zone.category].label} · Inside
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
