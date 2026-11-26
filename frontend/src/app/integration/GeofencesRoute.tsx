import GeofencesPage from '../../pages/GeofencesPage'
import { useVehicles } from '../../features/vehicles'
import { useFleetLocations } from '../../features/tracking'
import type { GeofenceMapFleet } from '../../features/geofences'
import { useActiveView } from '../../lib/query/useActiveView'
// Tracking consumes geofence categories. Compose its overlay here to avoid a feature cycle.
export default function GeofencesRoute() {
  const registry = useVehicles(),
    active = useActiveView()
  const positions = useFleetLocations(
    (registry.data ?? []).map((vehicle) => vehicle.id),
  )
  const fleet: GeofenceMapFleet = {
    vehicles: [],
    loading: registry.isPending,
    error: registry.isError ? registry.error.message : null,
    pending: 0,
    unavailable: 0,
    unlocated: 0,
  }
  const markers = []
  for (const [index, vehicle] of (registry.data ?? []).entries()) {
    const query = positions[index]
    if (!query?.data) {
      if (query?.isError) fleet.unavailable += 1
      else fleet.pending += 1
      continue
    }
    const position = query.data
    if (!position.location) {
      fleet.unlocated += 1
      continue
    }
    markers.push({
      id: vehicle.id,
      vehicleNumber: vehicle.vehicleNumber,
      driverName: vehicle.driverName,
      coordinate: position.location.coordinate,
      recordedAt: position.location.recordedAt,
      stale: query.isError || !active,
    })
  }
  fleet.vehicles = markers
  return <GeofencesPage fleet={fleet} />
}
