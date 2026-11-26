import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApi } from '../../../lib/http/context'
import { registerVehicle, vehicleKeys } from '../api/vehicles'
import type { VehicleRegistration } from '../schemas/registration'
export function useRegisterVehicle() {
  const { request } = useApi(),
    client = useQueryClient()
  return useMutation({
    mutationFn: (draft: VehicleRegistration) => registerVehicle(request, draft),
    retry: false,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: vehicleKeys.all })
    },
  })
}
