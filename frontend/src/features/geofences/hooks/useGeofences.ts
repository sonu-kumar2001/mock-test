import { useQuery } from '@tanstack/react-query'
import { useApi } from '../../../lib/http/context'
import { geofenceKeys, listGeofences } from '../api/geofences'
import type { GeofenceCategory } from '../schemas/geofence'
export function useGeofences(category: GeofenceCategory | null = null) {
  const { request } = useApi()
  return useQuery({
    queryKey: geofenceKeys.list(category),
    queryFn: ({ signal }) => listGeofences(request, signal, category),
    staleTime: 30_000,
  })
}
