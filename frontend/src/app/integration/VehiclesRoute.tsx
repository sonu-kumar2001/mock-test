import { useState } from 'react'
import VehiclesPage from '../../pages/VehiclesPage'
import { useVehicles, type VehicleRegistryRow } from '../../features/vehicles'
import { useFleetLocations } from '../../features/tracking'
import { LocationEditorBridge } from './LocationEditorBridge'
import { categoryPresentation } from '../../features/geofences'
import { useActiveView } from '../../lib/query/useActiveView'
import { environment } from '../../config/environment'
export default function VehiclesRoute() {
  const registry = useVehicles(),
    active = useActiveView()
  const vehicles = registry.data ?? [],
    positions = useFleetLocations(vehicles.map((vehicle) => vehicle.id))
  const [recordId, setRecordId] = useState<string | null>(null)
  const rows: VehicleRegistryRow[] = vehicles.map((vehicle, index) => {
    const query = positions[index],
      position = query?.data
    let state: VehicleRegistryRow['state'] = 'loading'
    if (position) state = position.location ? 'located' : 'unlocated'
    if (query?.isError) state = 'unavailable'
    if (position && (query?.isError || !active)) state = 'stale'
    return {
      vehicle,
      state,
      location: position?.location,
      memberships: (position?.memberships ?? []).map((zone) => ({
        id: zone.geofenceId,
        name: zone.geofenceName,
        category: categoryPresentation[zone.category].label,
      })),
      lastReadAt: query?.dataUpdatedAt ?? 0,
    }
  })
  const selected = rows.find((row) => row.vehicle.id === recordId)
  const refresh = () => {
    void registry.refetch()
    for (const query of positions) void query.refetch()
  }
  if (!environment.success) return null
  return (
    <>
      <VehiclesPage
        rows={rows}
        loading={registry.isPending}
        refreshing={registry.isFetching}
        error={registry.isError ? registry.error.message : null}
        refreshPaused={!active}
        onRefresh={refresh}
        onRecord={setRecordId}
      />
      {selected && (
        <LocationEditorBridge
          key={selected.vehicle.id}
          vehicles={[selected.vehicle]}
          selectedVehicleId={selected.vehicle.id}
          initialCoordinate={selected.location?.coordinate ?? null}
          mapConfig={{
            tileUrl: environment.data.mapTileUrl,
            attribution: environment.data.mapAttribution,
          }}
          onClose={() => setRecordId(null)}
          onAccepted={() => setRecordId(null)}
        />
      )}
    </>
  )
}
