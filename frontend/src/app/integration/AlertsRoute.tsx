import AlertsPage from '../../pages/AlertsPage'
import { useGeofences } from '../../features/geofences'
import { useVehicles } from '../../features/vehicles'
export default function AlertsRoute() {
  const zones = useGeofences(),
    vehicles = useVehicles()
  return (
    <AlertsPage
      references={{
        geofences: zones.data ?? [],
        vehicles: vehicles.data ?? [],
        geofencesLoading: zones.isPending,
        vehiclesLoading: vehicles.isPending,
        geofencesError: zones.isError ? zones.error.message : null,
        vehiclesError: vehicles.isError ? vehicles.error.message : null,
        onRefreshReferences: () => {
          void zones.refetch()
          void vehicles.refetch()
        },
      }}
    />
  )
}
