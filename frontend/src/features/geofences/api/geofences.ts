import type { ApiDependencies } from '../../../lib/http/context'
import {
  geofencesResponseSchema,
  type GeofenceCategory,
} from '../schemas/geofence'
import {
  createdGeofenceSchema,
  geofenceCommand,
  type GeofenceDraft,
} from '../schemas/geofence-draft'
export const geofenceKeys = {
  all: ['geofences'] as const,
  list: (category: GeofenceCategory | null = null) =>
    ['geofences', { category }] as const,
}
export async function listGeofences(
  request: ApiDependencies['request'],
  signal: AbortSignal,
  category: GeofenceCategory | null = null,
) {
  const query = category
    ? `?${new URLSearchParams({ category }).toString()}`
    : ''
  const response = await request(
    `/geofences${query}`,
    geofencesResponseSchema,
    {
      signal,
    },
  )
  return response.geofences.map((zone) => ({
    id: zone.id,
    name: zone.name,
    description: zone.description,
    category: zone.category,
    createdAt: zone.created_at,
    vertices: zone.coordinates.map(([latitude, longitude]) => ({
      latitude,
      longitude,
    })),
  }))
}
export type Geofence = Awaited<ReturnType<typeof listGeofences>>[number]

export function createGeofence(
  request: ApiDependencies['request'],
  draft: GeofenceDraft,
) {
  return request('/geofences', createdGeofenceSchema, {
    method: 'POST',
    body: geofenceCommand(draft),
  })
}
