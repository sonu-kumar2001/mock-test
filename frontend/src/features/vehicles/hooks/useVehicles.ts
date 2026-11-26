import { useQuery } from '@tanstack/react-query'
import { useApi } from '../../../lib/http/context'
import { listVehicles, vehicleKeys } from '../api/vehicles'
export function useVehicles() {
  const { request } = useApi()
  return useQuery({
    queryKey: vehicleKeys.all,
    queryFn: ({ signal }) => listVehicles(request, signal),
    staleTime: 30_000,
  })
}
