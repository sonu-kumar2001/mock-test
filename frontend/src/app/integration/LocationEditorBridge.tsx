import { useGeofences } from '../../features/geofences'
import {
  VehicleLocationSection,
  type LocationEditorRequest,
} from '../../features/tracking'
// Boundary reads are shared here; tracking owns only its editable sample/current-position workflow.
export function LocationEditorBridge(props: LocationEditorRequest) {
  const zones = useGeofences()
  return (
    <VehicleLocationSection
      {...props}
      zones={zones.data ?? []}
      zonesLoading={zones.isPending}
      zonesError={zones.isError ? zones.error.message : null}
    />
  )
}
