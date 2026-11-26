import { useEffect } from 'react'
import { useQueries, useQueryClient } from '@tanstack/react-query'
import { useApi } from '../../../lib/http/context'
import { useActiveView } from '../../../lib/query/useActiveView'
import { readCurrentLocation, trackingKeys } from '../api/tracking'
export function useFleetLocations(vehicleIds: readonly string[]) {
  const api = useApi(),
    active = useActiveView(),
    client = useQueryClient()
  useEffect(() => {
    if (!active) void client.cancelQueries({ queryKey: trackingKeys.all })
  }, [active, client])
  return useQueries({
    queries: vehicleIds.map((id) => ({
      queryKey: trackingKeys.current(id),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        readCurrentLocation(api, id, signal),
      enabled: active,
      staleTime: 0,
      refetchInterval: active ? 5000 : false,
      refetchIntervalInBackground: false,
      refetchOnWindowFocus: 'always' as const,
      refetchOnReconnect: 'always' as const,
    })),
  })
}
