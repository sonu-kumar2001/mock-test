import '../styles/vehicle-inspector.scss'
import { Link } from 'react-router-dom'
import { Button } from '../../../components/actions/Button'
import { Panel } from '../../../components/layout/Panel'
import {
  EmptyState,
  InlineNotice,
  LoadingSkeleton,
} from '../../../components/feedback/Feedback'
import { StatusBadge } from '../../../components/presentation/StatusBadge'
import { categoryPresentation } from '../../geofences'
import type { VehicleObservation } from '../types/observation'
import { observationLabels, observationTones } from '../data/observation-labels'
export function VehicleInspector({
  row,
  onRecord,
}: {
  row: VehicleObservation | undefined
  onRecord: () => void
}) {
  if (!row)
    return (
      <Panel title="Vehicle details">
        <EmptyState title="Select a vehicle">
          Choose a vehicle from the list or map to inspect its latest position.
        </EmptyState>
      </Panel>
    )
  const { vehicle, position, state, lastReadAt } = row
  return (
    <Panel
      title="Vehicle details"
      actions={
        <StatusBadge tone={observationTones[state]}>
          {observationLabels[state]}
        </StatusBadge>
      }
      footer={
        <div className="vehicle-inspector__actions">
          <Button onClick={onRecord}>Record location</Button>
          <Link to={`/history?vehicle_id=${encodeURIComponent(vehicle.id)}`}>
            Open event history
          </Link>
        </div>
      }
    >
      <div className="vehicle-inspector">
        <div className="vehicle-inspector__identity">
          <h3 className="font-mono">{vehicle.vehicleNumber}</h3>
          <p>{vehicle.vehicleType}</p>
        </div>
        <dl>
          <div>
            <dt>Driver</dt>
            <dd>{vehicle.driverName}</dd>
          </div>
          <div>
            <dt>Contact</dt>
            <dd>{vehicle.phone}</dd>
          </div>
        </dl>
        {state === 'loading' && (
          <LoadingSkeleton label="Loading current position" rows={2} />
        )}
        {state === 'unavailable' && (
          <InlineNotice tone="danger">
            The current position could not be read. No coordinates are assumed.
          </InlineNotice>
        )}
        {state === 'stale' && (
          <InlineNotice tone="warning">
            Showing the last successful position read at{' '}
            {new Date(lastReadAt).toLocaleTimeString()}. Refresh has paused or
            failed.
          </InlineNotice>
        )}
        {position && !position.location && (
          <EmptyState title="No location recorded">
            Record the first sample to locate this vehicle.
          </EmptyState>
        )}
        {position?.location && (
          <>
            <dl>
              <div>
                <dt>Coordinates</dt>
                <dd className="font-mono">
                  {position.location.coordinate.latitude},{' '}
                  {position.location.coordinate.longitude}
                </dd>
              </div>
              <div>
                <dt>
                  Recorded time (
                  {Intl.DateTimeFormat().resolvedOptions().timeZone})
                </dt>
                <dd>
                  <time dateTime={position.location.recordedAt}>
                    {new Date(position.location.recordedAt).toLocaleString()}
                  </time>
                </dd>
              </div>
            </dl>
            <h3>Current geofences</h3>
            {position.memberships.length === 0 ? (
              <p>Outside all saved geofences.</p>
            ) : (
              <ul className="vehicle-inspector__zones">
                {position.memberships.map((membership) => (
                  <li key={membership.geofenceId}>
                    <strong>{membership.geofenceName}</strong>
                    <span>
                      {categoryPresentation[membership.category].label} · Inside
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </Panel>
  )
}
