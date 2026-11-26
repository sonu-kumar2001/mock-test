import { useMutation, useQueryClient } from '@tanstack/react-query'
import { RequestError } from '../../../lib/http/errors'
import { useApi } from '../../../lib/http/context'
import { historyKeys } from '../../history'
import { recordLocation, trackingKeys } from '../api/tracking'
export function useRecordLocation() {
  const { request } = useApi(),
    client = useQueryClient()
  return useMutation({
    onError: (error, draft) => {
      if (error instanceof RequestError && error.status === 409)
        void client.invalidateQueries({
          queryKey: trackingKeys.current(draft.vehicleId),
        })
    },
    mutationFn: (draft: Parameters<typeof recordLocation>[1]) =>
      recordLocation(request, draft),
    retry: false,
    onSuccess: (_result, draft) => {
      void client.invalidateQueries({
        queryKey: trackingKeys.current(draft.vehicleId),
      })
      void client.invalidateQueries({ queryKey: historyKeys.all })
    },
  })
}
