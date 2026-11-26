import { useState } from 'react'
import { Plus, RefreshCw, Search } from 'lucide-react'
import { Button } from '../../../components/actions/Button'
import { Field, TextInput } from '../../../components/forms/Field'
import {
  EmptyState,
  ErrorState,
  InlineNotice,
  LoadingSkeleton,
} from '../../../components/feedback/Feedback'
import { VehicleRegistrationDrawer } from '../components/VehicleRegistrationDrawer'
import { VehicleRegistryList } from '../components/VehicleRegistryList'
import { filterRegistry, type VehicleLocationFilter } from '../data/registry'
import type { VehicleRegistryRow } from '../types/registry-row'
import '../styles/vehicle-registry.scss'
export type VehicleRegistryProps = {
  rows: readonly VehicleRegistryRow[]
  loading: boolean
  refreshing: boolean
  error: string | null
  refreshPaused: boolean
  onRefresh: () => void
  onRecord: (id: string) => void
}
export function VehicleRegistrySection({
  rows,
  loading,
  refreshing,
  error,
  refreshPaused,
  onRefresh,
  onRecord,
}: VehicleRegistryProps) {
  const [registering, setRegistering] = useState(false),
    [selectedId, setSelectedId] = useState<string | null>(null),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState<VehicleLocationFilter>('all')
  const shown = filterRegistry(rows, search, filter)
  const located = rows.filter((row) => row.location).length,
    stale = rows.filter((row) => row.state === 'stale').length,
    unavailable = rows.filter((row) => row.state === 'unavailable').length,
    pending = rows.filter((row) => row.state === 'loading').length
  let registrySummary = `${rows.length} registered`
  if (loading) registrySummary = 'Loading registry'
  if (error && rows.length === 0) registrySummary = 'Registry unavailable'
  return (
    <div className="vehicle-registry">
      <div className="vehicle-registry__toolbar">
        <div className="vehicle-registry__summary">
          <strong>{registrySummary}</strong>
          <span>{located} with recorded locations</span>
        </div>
        <Button onClick={() => setRegistering(true)}>
          <Plus size={17} aria-hidden="true" />
          Register vehicle
        </Button>
      </div>
      <div className="vehicle-registry__filters">
        <Field label="Search vehicles">
          {(props) => (
            <div className="vehicle-registry__search">
              <Search size={17} aria-hidden="true" />
              <TextInput
                {...props}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Vehicle number or driver"
              />
            </div>
          )}
        </Field>
        <div
          className="vehicle-registry__scope"
          role="group"
          aria-label="Location filter"
        >
          {(['all', 'located', 'unlocated'] as const).map((value) => (
            <Button
              key={value}
              variant={filter === value ? 'primary' : 'secondary'}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {value.charAt(0).toUpperCase() + value.slice(1)}
            </Button>
          ))}
        </div>
        <Button variant="secondary" pending={refreshing} onClick={onRefresh}>
          <RefreshCw size={16} aria-hidden="true" />
          Refresh vehicles
        </Button>
      </div>
      <p className="vehicle-registry__hint">
        {refreshPaused
          ? 'Position refresh paused while hidden or offline.'
          : 'Positions refresh every 5 seconds.'}{' '}
        Times: {Intl.DateTimeFormat().resolvedOptions().timeZone}. Filters use
        the last successful position read.
      </p>
      {error && (
        <ErrorState
          title="Vehicle registry could not refresh"
          message={error}
          onRetry={onRefresh}
        />
      )}
      {error && rows.length > 0 && (
        <InlineNotice tone="warning">
          Showing the last successful vehicle registry.
        </InlineNotice>
      )}
      {(stale > 0 || unavailable > 0 || pending > 0) && (
        <InlineNotice tone="warning">
          {pending} positions loading; {unavailable} unavailable; {stale}{' '}
          last-known positions marked stale. Other vehicles remain usable.
        </InlineNotice>
      )}
      {loading && <LoadingSkeleton label="Loading vehicle registry" rows={4} />}
      {!loading && !error && shown.length === 0 && (
        <EmptyState
          title={
            rows.length ? 'No matching vehicles' : 'Register your first vehicle'
          }
          action={
            <Button
              variant="secondary"
              onClick={() => {
                if (rows.length) {
                  setSearch('')
                  setFilter('all')
                } else setRegistering(true)
              }}
            >
              {rows.length ? 'Clear filters' : 'Register vehicle'}
            </Button>
          }
        >
          {rows.length
            ? 'Change the search or location filter to see more vehicles.'
            : 'Add a vehicle and driver to begin recording locations.'}
        </EmptyState>
      )}
      {shown.length > 0 && (
        <VehicleRegistryList
          rows={shown}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onRecord={onRecord}
        />
      )}
      <p className="vehicle-registry__hint">
        Showing {shown.length} of {rows.length} registered vehicles.
      </p>
      {registering && (
        <VehicleRegistrationDrawer
          onClose={() => setRegistering(false)}
          onRegistered={(id) => {
            setSelectedId(id)
            setSearch('')
            setFilter('all')
            setRegistering(false)
          }}
        />
      )}
    </div>
  )
}
