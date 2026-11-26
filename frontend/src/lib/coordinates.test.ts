import { describe, expect, it } from 'vitest'
import {
  closeRing,
  hasThreeDistinctVertices,
  toGeoJsonPosition,
  toLeafletPair,
  toRestPair,
} from './coordinates'
describe('coordinate boundaries', () => {
  it('keeps asymmetric coordinates and deliberate zero values in the required order', () => {
    const point = { latitude: 12.97, longitude: 77.59 }
    expect(toRestPair(point)).toEqual([12.97, 77.59])
    expect(toLeafletPair(point)).toEqual([12.97, 77.59])
    expect(toGeoJsonPosition(point)).toEqual([77.59, 12.97])
    expect(toRestPair({ latitude: 0, longitude: 0 })).toEqual([0, 0])
  })
  it('closes once, removes extra closing points, and does not mutate its source', () => {
    const a = { latitude: 0, longitude: 1 },
      b = { latitude: 1, longitude: 2 },
      c = { latitude: 2, longitude: 0 }
    const vertices = Object.freeze([a, b, c])
    expect(closeRing(vertices)).toEqual([a, b, c, a])
    expect(closeRing([a, b, c, a, a])).toEqual([a, b, c, a])
    expect(vertices).toHaveLength(3)
    expect(closeRing([])).toEqual([])
  })
  it('requires three distinct vertices rather than counting repeated points', () => {
    expect(
      hasThreeDistinctVertices([
        { latitude: 0, longitude: 0 },
        { latitude: 1, longitude: 1 },
        { latitude: 0, longitude: 0 },
      ]),
    ).toBe(false)
  })
})
