import { z } from 'zod'
import type { Coordinate } from '../../types/coordinate'
import { RequestError } from './errors'

export type PlaceSearchResult = {
  name: string
  address: string
  coordinate: Coordinate
  bounds: { southWest: Coordinate; northEast: Coordinate } | null
}
export type PlaceSearch = (
  query: string,
  signal: AbortSignal,
) => Promise<readonly PlaceSearchResult[]>
type ScheduleSearch = <T>(
  task: () => Promise<T>,
  signal: AbortSignal,
) => Promise<T>

const longitude = z.number().finite().min(-180).max(180)
const latitude = z.number().finite().min(-90).max(90)
const text = z.string().optional()
const responseSchema = z.object({
  features: z
    .array(
      z.object({
        type: z.literal('Feature'),
        geometry: z.object({
          type: z.literal('Point'),
          coordinates: z.tuple([longitude, latitude]),
        }),
        properties: z.object({
          name: text,
          street: text,
          housenumber: text,
          postcode: text,
          district: text,
          city: text,
          county: text,
          state: text,
          country: text,
          extent: z
            .tuple([longitude, latitude, longitude, latitude])
            .refine(
              ([west, north, east, south]) => west <= east && south <= north,
            )
            .optional(),
        }),
      }),
    )
    .max(50),
})

function waitForSlot(delay: number, signal: AbortSignal) {
  signal.throwIfAborted()
  if (delay <= 0) return Promise.resolve()
  return new Promise<void>((resolve, reject) => {
    const cancel = () => {
      clearTimeout(timer)
      const reason: unknown = signal.reason
      reject(
        reason instanceof Error
          ? reason
          : new DOMException('Location search cancelled.', 'AbortError'),
      )
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel)
      resolve()
    }, delay)
    signal.addEventListener('abort', cancel, { once: true })
  })
}

export function createPlaceSearchClient(
  endpoint: string,
  schedule: ScheduleSearch,
): PlaceSearch {
  const cache = new Map<
    string,
    { expiresAt: number; places: readonly PlaceSearchResult[] }
  >()
  let lastStartedAt = 0
  return async (query, callerSignal) => {
    const term = query.trim().replace(/\s+/g, ' ')
    if (term.length < 2 || term.length > 200)
      throw new RequestError(
        'http',
        'Enter a place name or address between 2 and 200 characters.',
        400,
      )
    const key = term.toLowerCase()
    const cached = cache.get(key)
    if (callerSignal.aborted)
      throw new RequestError('cancelled', 'Location search cancelled.')
    if (cached && cached.expiresAt > Date.now()) return cached.places
    cache.delete(key)
    const timeout = AbortSignal.timeout(10_000)
    const signal = AbortSignal.any([callerSignal, timeout])
    try {
      return await schedule(async () => {
        // Only explicit searches use this single worker. Recheck the cache
        // after queuing so two map controls do not repeat the same lookup.
        const existing = cache.get(key)
        if (existing && existing.expiresAt > Date.now()) return existing.places
        await waitForSlot(1000 - (Date.now() - lastStartedAt), signal)
        signal.throwIfAborted()
        lastStartedAt = Date.now()
        const url = new URL(endpoint)
        url.searchParams.set('q', term)
        url.searchParams.set('limit', '5')
        url.searchParams.set('lang', 'en')
        const response = await fetch(url, {
          signal,
          credentials: 'omit',
          headers: { Accept: 'application/json' },
        })
        if (!response.ok)
          throw new RequestError(
            'http',
            response.status === 429
              ? 'Location search is busy. Wait a moment and search again.'
              : 'Location search is unavailable. Try again or use the map directly.',
            response.status,
          )
        let payload: unknown
        try {
          payload = await response.json()
        } catch {
          signal.throwIfAborted()
          throw new RequestError(
            'protocol',
            'Location search returned an unreadable response. Try again.',
          )
        }
        const parsed = responseSchema.safeParse(payload)
        if (!parsed.success)
          throw new RequestError(
            'protocol',
            'Location search returned unexpected results. Try again.',
          )
        const places = parsed.data.features
          .slice(0, 5)
          .map(({ geometry, properties }) => {
            const [longitude, latitude] = geometry.coordinates
            const street = [properties.housenumber, properties.street]
              .filter(Boolean)
              .join(' ')
            const name =
              properties.name ||
              street ||
              properties.city ||
              properties.district ||
              'Location'
            const address = [
              ...new Set(
                [
                  street,
                  properties.district,
                  properties.city,
                  properties.county,
                  properties.state,
                  properties.postcode,
                  properties.country,
                ].filter((part) => part && part !== name),
              ),
            ].join(', ')
            const extent = properties.extent
            return {
              name,
              address,
              coordinate: { latitude, longitude },
              bounds: extent
                ? {
                    southWest: { latitude: extent[3], longitude: extent[0] },
                    northEast: { latitude: extent[1], longitude: extent[2] },
                  }
                : null,
            }
          })
        cache.set(key, { places, expiresAt: Date.now() + 300_000 })
        if (cache.size > 50) {
          const oldest = cache.keys().next().value
          if (oldest !== undefined) cache.delete(oldest)
        }
        return places
      }, signal)
    } catch (error) {
      if (callerSignal.aborted)
        throw new RequestError('cancelled', 'Location search cancelled.')
      if (timeout.aborted)
        throw new RequestError(
          'timeout',
          'Location search timed out. Try again.',
        )
      if (error instanceof RequestError) throw error
      throw new RequestError(
        'network',
        'Unable to reach location search. Check your connection or use the map directly.',
      )
    }
  }
}
