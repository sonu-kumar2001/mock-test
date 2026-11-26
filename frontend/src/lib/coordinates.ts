import type { Coordinate } from '../types/coordinate'
export function toRestPair({
  latitude,
  longitude,
}: Coordinate): [number, number] {
  return [latitude, longitude]
}
export function toLeafletPair({
  latitude,
  longitude,
}: Coordinate): [number, number] {
  return [latitude, longitude]
}
export function toGeoJsonPosition({
  latitude,
  longitude,
}: Coordinate): [number, number] {
  return [longitude, latitude]
}
export function sameCoordinate(a: Coordinate, b: Coordinate) {
  return a.latitude === b.latitude && a.longitude === b.longitude
}
export function closeRing(vertices: readonly Coordinate[]): Coordinate[] {
  const first = vertices[0]
  if (!first) return []
  const ring = vertices.map((vertex) => ({ ...vertex }))
  while (ring.length > 1 && sameCoordinate(ring[ring.length - 1]!, first))
    ring.pop()
  return [...ring, { ...first }]
}
export function hasThreeDistinctVertices(vertices: readonly Coordinate[]) {
  return (
    new Set(
      vertices.map(({ latitude, longitude }) => `${latitude},${longitude}`),
    ).size >= 3
  )
}
