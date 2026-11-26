export type AlertRuleReferences = {
  geofences: readonly { id: string; name: string }[]
  vehicles: readonly { id: string; vehicleNumber: string; driverName: string }[]
  geofencesLoading: boolean
  vehiclesLoading: boolean
  geofencesError: string | null
  vehiclesError: string | null
  onRefreshReferences: () => void
}
