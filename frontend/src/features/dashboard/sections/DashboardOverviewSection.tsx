import { lazy, Suspense, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { Button } from '../../../components/actions/Button'
import { Field, Select } from '../../../components/forms/Field'
import { Panel } from '../../../components/layout/Panel'
import { useOutsideSelection } from '../../../components/selection/useOutsideSelection'
import {
  InlineNotice,
  LoadingSkeleton,
} from '../../../components/feedback/Feedback'
import { environment } from '../../../config/environment'
import { useActiveView } from '../../../lib/query/useActiveView'
import { useGeofences, categoryPresentation } from '../../geofences'
import { useVehicles } from '../../vehicles'
import { useCrossingCount } from '../../history'
import { useFleetLocations, type LocationEditorRequest } from '../../tracking'
import { LiveAlertFeed } from '../../alerts'
import { DashboardSummary } from '../components/DashboardSummary'
import { FleetList } from '../components/FleetList'
import { VehicleInspector } from '../components/VehicleInspector'
import type { VehicleObservation } from '../types/observation'
import '../styles/dashboard-overview.scss'
const DashboardMap = lazy(() => import('../components/DashboardMap'))
export function DashboardOverviewSection({
  renderLocationEditor,
}: {
  renderLocationEditor: (request: LocationEditorRequest) => ReactNode
}) {
  const vehicles = useVehicles(),
    geofences = useGeofences(),
    crossings = useCrossingCount(),
    active = useActiveView()
  const registry = vehicles.data ?? [],
    positions = useFleetLocations(registry.map((vehicle) => vehicle.id))
  const [selectedId, setSelectedId] = useState<string | null>(null),
    [search, setSearch] = useState(''),
    [category, setCategory] = useState('')
  const [viewRevision, setViewRevision] = useState(0)
  const [params, setParams] = useSearchParams(),
    drawerOpen = params.get('recordLocation') === '1'
  const rows: VehicleObservation[] = registry.map((vehicle, index) => {
    const query = positions[index],
      data = query?.data
    let state: VehicleObservation['state'] = 'loading'
    if (data) state = data.location ? 'located' : 'unlocated'
    if (query?.isError) state = 'unavailable'
    if (data && (query?.isError || !active)) state = 'stale'
    return {
      vehicle,
      position: data,
      state,
      lastReadAt: query?.dataUpdatedAt ?? 0,
    }
  })
  const selected = rows.find((row) => row.vehicle.id === selectedId)
  const filtered = rows.filter((row) =>
    `${row.vehicle.vehicleNumber} ${row.vehicle.driverName}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  )
  const zones = (geofences.data ?? []).filter(
    (zone) => !category || zone.category === category,
  )
  const select = (id: string) => {
    setSelectedId(id)
    setViewRevision((revision) => revision + 1)
    const row = rows.find((item) => item.vehicle.id === id)
    if (!row) void vehicles.refetch()
  }
  const clearSelection = () => setSelectedId(null)
  useOutsideSelection(selectedId !== null && !drawerOpen, clearSelection)
  const toggleSelection = (id: string) => {
    if (id === selectedId) clearSelection()
    else select(id)
  }
  const closeDrawer = () => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('recordLocation')
        return next
      },
      { replace: true },
    )
  }
  const openDrawer = () => {
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.set('recordLocation', '1')
      return next
    })
  }
  const refresh = () => {
    void vehicles.refetch()
    void geofences.refetch()
    void crossings.refetch()
    for (const query of positions) void query.refetch()
  }
  const located = rows.filter((row) => row.position?.location).length,
    stale = rows.filter((row) => row.state === 'stale').length,
    pending = rows.filter((row) => row.state === 'loading').length,
    failed = rows.filter((row) => row.state === 'unavailable').length
  if (!environment.success) return null
  const mapConfig = {
    tileUrl: environment.data.mapTileUrl,
    attribution: environment.data.mapAttribution,
  }
  let positionDetail = 'Latest recorded samples'
  if (failed) positionDetail = `${failed} positions unavailable`
  if (pending) positionDetail = `${pending} positions loading`
  if (stale) positionDetail = `${stale} stale · ${pending} pending`
  const metrics = [
    {
      label: 'Registered vehicles',
      value: vehicles.data ? registry.length : '—',
      detail: vehicles.isError ? 'Registry refresh failed' : 'Fleet registry',
    },
    {
      label: 'Located vehicles',
      value: vehicles.data ? `${located}/${registry.length}` : '—',
      detail: positionDetail,
    },
    {
      label: 'Geofences',
      value: geofences.data ? geofences.data.length : '—',
      detail: geofences.isError
        ? 'Geofence refresh failed'
        : `${zones.length} shown on map`,
    },
    {
      label: 'Total crossings',
      value: crossings.data ?? '—',
      detail: crossings.isError
        ? 'Count refresh failed'
        : 'All recorded boundary changes',
    },
  ]
  return (
    <div className="dashboard">
      <DashboardSummary metrics={metrics} />
      <div className="dashboard__toolbar">
        <Field label="Zone category">
          {(props) => (
            <Select
              {...props}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">All categories</option>
              {Object.entries(categoryPresentation).map(
                ([value, presentation]) => (
                  <option key={value} value={value}>
                    {presentation.label}
                  </option>
                ),
              )}
            </Select>
          )}
        </Field>
        <div className="dashboard__refresh">
          <span>
            {active
              ? 'Positions refresh every 5 seconds'
              : 'Position refresh paused while hidden or offline'}
          </span>
          <Button variant="secondary" onClick={refresh} disabled={!active}>
            <RefreshCw aria-hidden="true" />
            Refresh dashboard
          </Button>
        </div>
      </div>
      {geofences.isError && (
        <InlineNotice tone="warning">
          {geofences.data
            ? 'Showing saved geofences from the last successful read.'
            : 'Geofences could not be loaded. The map does not imply there are no zones.'}
        </InlineNotice>
      )}
      {crossings.isError && (
        <InlineNotice tone="warning">
          The crossing count could not refresh.{' '}
          {crossings.data !== undefined
            ? 'The last known count is shown.'
            : 'No count is assumed.'}
        </InlineNotice>
      )}
      {(failed > 0 || stale > 0) && (
        <InlineNotice tone="warning">
          {failed} positions unavailable; {stale} last-known positions shown as
          stale. Other vehicles remain usable.
        </InlineNotice>
      )}
      <div className="dashboard__workspace">
        <FleetList
          rows={filtered}
          search={search}
          onSearch={setSearch}
          selectedId={selectedId}
          onSelect={toggleSelection}
          loading={vehicles.isPending}
          error={vehicles.isError ? vehicles.error.message : null}
          onRetry={() => {
            void vehicles.refetch()
          }}
        />
        <div className="dashboard__map">
          <Suspense
            fallback={<LoadingSkeleton label="Loading fleet map" rows={5} />}
          >
            <DashboardMap
              rows={rows}
              zones={zones}
              selectedId={selectedId}
              onSelect={toggleSelection}
              onClearSelection={clearSelection}
              viewRevision={viewRevision}
              mapConfig={mapConfig}
            />
          </Suspense>
          {geofences.isPending && (
            <p className="dashboard__hint" role="status">
              Loading geofence boundaries…
            </p>
          )}
          <div className="dashboard__legend" aria-label="Geofence legend">
            {Object.entries(categoryPresentation).map(([key, presentation]) => (
              <span key={key}>
                <i
                  style={{ background: presentation.color }}
                  aria-hidden="true"
                />
                {presentation.label}
              </span>
            ))}
          </div>
        </div>
        <div className="dashboard__inspector" data-selection-preserve>
          <VehicleInspector row={selected} onRecord={openDrawer} />
        </div>
      </div>
      <Panel title="Live alerts">
        <LiveAlertFeed onInspect={select} />
      </Panel>
      {drawerOpen &&
        renderLocationEditor({
          vehicles: registry,
          selectedVehicleId: selectedId,
          initialCoordinate: selected?.position?.location?.coordinate ?? null,
          mapConfig,
          onClose: closeDrawer,
          onAccepted: (id) => {
            select(id)
            closeDrawer()
          },
        })}
    </div>
  )
}
