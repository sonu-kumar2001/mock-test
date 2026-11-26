import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApi } from '../../../lib/http/context'
import { createGeofence, geofenceKeys } from '../api/geofences'
import type { GeofenceDraft } from '../schemas/geofence-draft'
export function useCreateGeofence() {
  const { request } = useApi(),
    client = useQueryClient()
  return useMutation({
    mutationFn: (draft: GeofenceDraft) => createGeofence(request, draft),
    retry: false,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: geofenceKeys.all })
    },
  })
}
