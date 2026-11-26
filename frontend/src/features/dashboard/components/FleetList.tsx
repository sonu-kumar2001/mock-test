import '../styles/fleet-list.scss'
import { Search, Truck } from 'lucide-react'
import { Button } from '../../../components/actions/Button'
import { Field, TextInput } from '../../../components/forms/Field'
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from '../../../components/feedback/Feedback'
import { StatusBadge } from '../../../components/presentation/StatusBadge'
import type { VehicleObservation } from '../types/observation'
import { observationLabels, observationTones } from '../data/observation-labels'
export function FleetList({
  rows,
  search,
  onSearch,
  selectedId,
  onSelect,
  loading,
  error,
  onRetry,
}: {
  rows: readonly VehicleObservation[]
  search: string
  onSearch: (value: string) => void
  selectedId: string | null
  onSelect: (id: string) => void
  loading: boolean
  error: string | null
  onRetry: () => void
}) {
  return (
    <section className="fleet-list" aria-label="Fleet vehicles">
      <div className="fleet-list__heading">
        <h2>
          <Truck size={18} aria-hidden="true" />
          Vehicles
        </h2>
        <span>{rows.length} shown</span>
      </div>
      <Field label="Search vehicles">
        {(props) => (
          <div className="fleet-list__search">
            <Search size={16} aria-hidden="true" />
            <TextInput
              {...props}
              value={search}
              onChange={(event) => onSearch(event.target.value)}
              placeholder="Vehicle number or driver"
            />
          </div>
        )}
      </Field>
      {error && (
        <ErrorState
          title="Vehicle registry unavailable"
          message={error}
          onRetry={onRetry}
        />
      )}
      {loading && <LoadingSkeleton label="Loading vehicles" />}
      {!loading && !error && rows.length === 0 && (
        <EmptyState
          title={search ? 'No matching vehicles' : 'No vehicles registered'}
        >
          {search
            ? 'Try another vehicle number or driver.'
            : 'Registered vehicles will appear here.'}
        </EmptyState>
      )}
      <ul className="fleet-list__items">
        {rows.map((row) => (
          <li key={row.vehicle.id} data-selection-preserve>
            <Button
              variant="ghost"
              className="fleet-list__vehicle"
              aria-pressed={selectedId === row.vehicle.id}
              onClick={() => onSelect(row.vehicle.id)}
            >
              <span>
                <strong className="font-mono">
                  {row.vehicle.vehicleNumber}
                </strong>
                <span className="fleet-list__driver">
                  {row.vehicle.driverName}
                </span>
              </span>
              <StatusBadge tone={observationTones[row.state]}>
                {observationLabels[row.state]}
              </StatusBadge>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
