import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, RefreshCw } from 'lucide-react'
import { Button } from '../../../components/actions/Button'
import { Field, Select } from '../../../components/forms/Field'
import { InlineNotice } from '../../../components/feedback/Feedback'
import { useOutsideSelection } from '../../../components/selection/useOutsideSelection'
import { environment } from '../../../config/environment'
import { categoryPresentation } from '../data/categories'
import { categorySchema, type GeofenceCategory } from '../schemas/geofence'
import { useGeofences } from '../hooks/useGeofences'
import { GeofenceList } from '../components/GeofenceList'
import { GeofenceMapPanel } from '../components/GeofenceMapPanel'
import { GeofenceCreateWorkspace } from '../components/GeofenceCreateWorkspace'
import type { GeofenceMapFleet } from '../types/map-fleet'
import '../styles/geofence-management.scss'
export function GeofenceManagementSection({
  fleet,
}: {
  fleet: GeofenceMapFleet
}) {
  const [category, setCategory] = useState<GeofenceCategory | null>(null),
    [selection, setSelection] = useState<{
      id: string | null
      revision: number
    }>({ id: null, revision: 0 })
  const [params, setParams] = useSearchParams(),
    creating = params.get('create') === '1'
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(
    null,
  )
  const query = useGeofences(category)
  const zones = query.data ?? []
  let registrySummary = 'Loading zone registry'
  if (query.isError) registrySummary = 'Zone count unavailable'
  if (query.data) registrySummary = `${zones.length} saved zones`
  const select = (id: string) => {
    setSelectedVehicleId(null)
    setSelection((previous) => ({ id, revision: previous.revision + 1 }))
  }
  const clearSelection = () => {
    setSelectedVehicleId(null)
    setSelection((previous) => {
      if (previous.id === null) return previous
      return { ...previous, id: null }
    })
  }
  const toggleSelection = (id: string) => {
    if (selection.id === id) clearSelection()
    else select(id)
  }
  useOutsideSelection(
    !creating && (selection.id !== null || selectedVehicleId !== null),
    clearSelection,
  )
  const setCreating = (open: boolean) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        if (open) next.set('create', '1')
        else next.delete('create')
        return next
      },
      { replace: !open },
    )
  if (!environment.success) return null
  const map = {
    zones,
    fleet,
    selection,
    selectedVehicleId,
    onSelectVehicle: setSelectedVehicleId,
    onSelect: toggleSelection,
    onClearSelection: clearSelection,
    mapConfig: {
      tileUrl: environment.data.mapTileUrl,
      attribution: environment.data.mapAttribution,
    },
  }
  return (
    <div className="geofence-management">
      {!creating && (
        <div className="geofence-management__toolbar">
          <Field label="Filter by category">
            {(props) => (
              <Select
                {...props}
                value={category ?? ''}
                onChange={(event) => {
                  const result = categorySchema.safeParse(event.target.value)
                  setCategory(result.success ? result.data : null)
                  clearSelection()
                }}
              >
                <option value="">All categories</option>
                {Object.entries(categoryPresentation).map(([value, item]) => (
                  <option key={value} value={value}>
                    {item.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div>
            <span className="geofence-management__count">
              {registrySummary}
            </span>
            <Button onClick={() => setCreating(true)}>
              <Plus size={17} aria-hidden="true" />
              Create geofence
            </Button>
            <Button
              variant="secondary"
              pending={query.isFetching}
              onClick={() => {
                void query.refetch()
              }}
            >
              <RefreshCw size={16} aria-hidden="true" />
              Refresh zones
            </Button>
          </div>
        </div>
      )}
      {creating && query.isError && (
        <InlineNotice tone="warning">
          Saved boundaries could not refresh. Your new draft remains editable.
        </InlineNotice>
      )}
      {creating ? (
        <GeofenceCreateWorkspace
          map={map}
          onCancel={() => setCreating(false)}
          onCreated={(id, savedCategory) => {
            setCategory(savedCategory)
            select(id)
            setCreating(false)
          }}
        />
      ) : (
        <div className="geofence-workspace">
          <GeofenceList
            zones={zones}
            loading={query.isPending}
            error={query.isError ? query.error.message : null}
            filtered={category !== null}
            selectedId={selection.id}
            onSelect={toggleSelection}
            onRetry={() => {
              void query.refetch()
            }}
            onCreate={() => setCreating(true)}
          />
          <GeofenceMapPanel {...map} />
        </div>
      )}
    </div>
  )
}
