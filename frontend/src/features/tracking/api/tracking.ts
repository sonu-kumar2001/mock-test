import type { ApiDependencies } from '../../../lib/http/context'
import {
  acceptedLocationSchema,
  currentLocationSchema,
  type LocationDraft,
} from '../schemas/location'
export const trackingKeys = {
  all: ['tracking', 'current'] as const,
  current: (vehicleId: string) => ['tracking', 'current', vehicleId] as const,
}
export async function readCurrentLocation(
  api: ApiDependencies,
  vehicleId: string,
  signal: AbortSignal,
) {
  const response = await api.scheduleRead(
    () =>
      api.request(
        `/vehicles/location/${encodeURIComponent(vehicleId)}`,
        currentLocationSchema,
        { signal },
      ),
    signal,
  )
  return {
    vehicleId: response.vehicle_id,
    vehicleNumber: response.vehicle_number,
    location: response.current_location
      ? {
          coordinate: {
            latitude: response.current_location.latitude,
            longitude: response.current_location.longitude,
          },
          recordedAt: response.current_location.timestamp,
        }
      : null,
    memberships: response.current_geofences.map((zone) => ({
      geofenceId: zone.geofence_id,
      geofenceName: zone.geofence_name,
      category: zone.category,
    })),
  }
}
export async function recordLocation(
  request: ApiDependencies['request'],
  draft: LocationDraft,
) {
  return request('/vehicles/location', acceptedLocationSchema, {
    method: 'POST',
    body: {
      vehicle_id: draft.vehicleId,
      latitude: Number(draft.latitude),
      longitude: Number(draft.longitude),
      timestamp: draft.timestamp,
    },
  })
}
export type CurrentPosition = Awaited<ReturnType<typeof readCurrentLocation>>
