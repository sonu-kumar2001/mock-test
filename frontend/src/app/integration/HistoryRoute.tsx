import HistoryPage from '../../pages/HistoryPage'
import { useGeofences } from '../../features/geofences'
import { useVehicles } from '../../features/vehicles'
import { environment } from '../../config/environment'
export default function HistoryRoute() {
  const vehicles = useVehicles(),
    zones = useGeofences()
  if (!environment.success) return null
  return (
    <HistoryPage
      references={{
        vehicles: vehicles.data ?? [],
        geofences: zones.data ?? [],
        vehiclesLoading: vehicles.isPending,
        geofencesLoading: zones.isPending,
        vehiclesError: vehicles.isError ? vehicles.error.message : null,
        geofencesError: zones.isError ? zones.error.message : null,
        onRefresh: () => {
          void vehicles.refetch()
          void zones.refetch()
        },
      }}
      mapConfig={{
        tileUrl: environment.data.mapTileUrl,
        attribution: environment.data.mapAttribution,
      }}
    />
  )
}
