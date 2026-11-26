import { z } from 'zod'
import { categorySchema } from './geofence'
import {
  latitudeSchema,
  longitudeSchema,
  timeNsSchema,
} from '../../../lib/http/wire-schemas'
import {
  closeRing,
  hasThreeDistinctVertices,
  sameCoordinate,
  toRestPair,
} from '../../../lib/coordinates'
import type { Coordinate } from '../../../types/coordinate'
const text = z
  .string()
  .refine(
    (value) => !value.includes('\0'),
    'Remove the unsupported null character',
  )
export const vertexDraftSchema = z.object({
  latitude: z
    .string()
    .trim()
    .min(1, 'Enter a latitude')
    .refine(
      (value) => latitudeSchema.safeParse(Number(value)).success,
      'Latitude must be between -90 and 90',
    ),
  longitude: z
    .string()
    .trim()
    .min(1, 'Enter a longitude')
    .refine(
      (value) => longitudeSchema.safeParse(Number(value)).success,
      'Longitude must be between -180 and 180',
    ),
})
export const geofenceDraftSchema = z.object({
  name: text.pipe(z.string().trim().min(1, 'Enter a zone name')),
  description: text,
  category: categorySchema,
  vertices: z
    .array(vertexDraftSchema)
    .min(3, 'Add at least three distinct points')
    .refine(
      (rows) =>
        hasThreeDistinctVertices(
          rows.map((row) => ({
            latitude: Number(row.latitude),
            longitude: Number(row.longitude),
          })),
        ),
      'Add at least three distinct points',
    ),
})
export const createdGeofenceSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  status: z.literal('active'),
  time_ns: timeNsSchema,
})
export type GeofenceDraft = z.infer<typeof geofenceDraftSchema>
export type VertexDraft = z.infer<typeof vertexDraftSchema>
export function readDraftVertices(
  rows: readonly VertexDraft[],
): Coordinate[] | null {
  const result = z.array(vertexDraftSchema).safeParse(rows)
  if (!result.success) return null
  return result.data.map((row) => ({
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
  }))
}
export function withoutClosingPoint(
  vertices: readonly Coordinate[],
): Coordinate[] {
  const result = [...vertices]
  const first = result[0]
  if (!first) return result
  while (result.length > 1 && sameCoordinate(first, result[result.length - 1]!))
    result.pop()
  return result
}
export function geofenceCommand(draft: GeofenceDraft) {
  const vertices = readDraftVertices(draft.vertices)
  if (!vertices) throw new Error('Invalid geofence coordinates')
  return {
    name: draft.name.trim(),
    description: draft.description,
    category: draft.category,
    coordinates: closeRing(vertices).map(toRestPair),
  }
}
