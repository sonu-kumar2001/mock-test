import { Button } from '../../../components/actions/Button'
import { StatusBadge } from '../../../components/presentation/StatusBadge'
import type { VehicleRegistryRow } from '../types/registry-row'
import { vehiclePositionPresentation } from '../data/registry'
import '../styles/vehicle-registry-list.scss'
function PositionDetails({ row }: { row: VehicleRegistryRow }) {
  if (row.location)
    return (
      <>
        <span className="font-mono">
          {row.location.coordinate.latitude},{' '}
          {row.location.coordinate.longitude}
        </span>
        <time dateTime={row.location.recordedAt}>
          {new Date(row.location.recordedAt).toLocaleString()}
        </time>
      </>
    )
  if (row.state === 'loading') return <>Loading position…</>
  if (row.location === null) return <>No location recorded</>
  return <>Position unavailable</>
}
function MembershipDetails({ row }: { row: VehicleRegistryRow }) {
  if (row.location === undefined)
    return (
      <>
        {row.state === 'loading'
          ? 'Loading geofences…'
          : 'Membership unavailable'}
      </>
    )
  if (row.location === null) return <>No location recorded</>
  if (row.memberships.length === 0) return <>Outside all saved geofences</>
  return (
    <ul className="vehicle-registry-list__zones">
      {row.memberships.map((zone) => (
        <li key={zone.id}>
          <strong>{zone.name}</strong>
          <span>{zone.category} · Inside</span>
        </li>
      ))}
    </ul>
  )
}
export function VehicleRegistryList({
  rows,
  selectedId,
  onSelect,
  onRecord,
}: {
  rows: readonly VehicleRegistryRow[]
  selectedId: string | null
  onSelect: (id: string) => void
  onRecord: (id: string) => void
}) {
  return (
    <section className="vehicle-registry-list" aria-label="Registered vehicles">
      <div className="vehicle-registry-list__columns" aria-hidden="true">
        <span>Vehicle</span>
        <span>Driver & contact</span>
        <span>Vehicle type</span>
        <span>Current geofences</span>
        <span>Coordinates & recorded time</span>
        <span>Status</span>
        <span>Action</span>
      </div>
      <ul className="vehicle-registry-list__rows">
        {rows.map((row) => {
          const status = vehiclePositionPresentation[row.state]
          return (
            <li key={row.vehicle.id}>
              <article
                aria-label={row.vehicle.vehicleNumber}
                className={`vehicle-registry-list__row${selectedId === row.vehicle.id ? ' vehicle-registry-list__row--selected' : ''}`}
              >
                <div className="vehicle-registry-list__identity">
                  <Button
                    variant="ghost"
                    aria-pressed={selectedId === row.vehicle.id}
                    onClick={() => onSelect(row.vehicle.id)}
                  >
                    {row.vehicle.vehicleNumber}
                  </Button>
                </div>
                <dl className="vehicle-registry-list__facts">
                  <div>
                    <dt>Driver & contact</dt>
                    <dd>
                      <strong>{row.vehicle.driverName}</strong>
                      <span>{row.vehicle.phone}</span>
                    </dd>
                  </div>
                  <div>
                    <dt>Vehicle type</dt>
                    <dd>{row.vehicle.vehicleType}</dd>
                  </div>
                  <div>
                    <dt>Current geofences</dt>
                    <dd>
                      <MembershipDetails row={row} />
                    </dd>
                  </div>
                  <div>
                    <dt>Coordinates & recorded time</dt>
                    <dd>
                      <PositionDetails row={row} />
                    </dd>
                  </div>
                  <div>
                    <dt>Location status</dt>
                    <dd>
                      <StatusBadge tone={status.tone}>
                        {status.label}
                      </StatusBadge>
                      {row.state === 'stale' && (
                        <span>
                          Last read{' '}
                          {new Date(row.lastReadAt).toLocaleTimeString()}.
                          Refresh paused or failed.
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>
                <Button
                  variant="secondary"
                  aria-label={`Record location for ${row.vehicle.vehicleNumber}`}
                  onClick={() => {
                    onSelect(row.vehicle.id)
                    onRecord(row.vehicle.id)
                  }}
                >
                  Record location
                </Button>
              </article>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
