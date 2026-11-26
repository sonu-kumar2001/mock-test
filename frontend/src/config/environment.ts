import { z } from 'zod'

const httpUrl = z
  .url()
  .refine(
    (value) =>
      URL.canParse(value) &&
      ['http:', 'https:'].includes(new URL(value).protocol),
    'Use an HTTP or HTTPS URL',
  )
const environmentSchema = z
  .object({
    apiBaseUrl: httpUrl.refine((value) => {
      if (!URL.canParse(value)) return false
      const url = new URL(value)
      return (
        url.pathname === '/' &&
        !url.search &&
        !url.hash &&
        !url.username &&
        !url.password
      )
    }, 'Use a backend origin without a path, credentials, query, or fragment'),
    wsUrl: z.url().refine((value) => {
      if (!URL.canParse(value)) return false
      const url = new URL(value)
      return (
        ['ws:', 'wss:'].includes(url.protocol) &&
        url.pathname === '/ws/alerts' &&
        !url.username &&
        !url.password &&
        !url.hash
      )
    }, 'Use a WS or WSS URL ending in /ws/alerts'),
    mapTileUrl: httpUrl.refine(
      (value) => ['{z}', '{x}', '{y}'].every((token) => value.includes(token)),
      'Include {z}, {x}, and {y} tile placeholders',
    ),
    mapAttribution: z.string().trim().min(1),
    placeSearchUrl: httpUrl.refine((value) => {
      if (!URL.canParse(value)) return false
      const url = new URL(value)
      return !url.username && !url.password && !url.search && !url.hash
    }, 'Use a place search endpoint without credentials, query, or fragment'),
  })
  .superRefine((value, context) => {
    if (
      globalThis.location?.protocol === 'https:' &&
      (!value.apiBaseUrl.startsWith('https:') ||
        !value.wsUrl.startsWith('wss:') ||
        !value.mapTileUrl.startsWith('https:') ||
        !value.placeSearchUrl.startsWith('https:'))
    ) {
      context.addIssue({
        code: 'custom',
        message: 'HTTPS pages require HTTPS API/tiles/search and WSS sockets',
        path: ['apiBaseUrl'],
      })
    }
  })

export function parseEnvironment(values: Record<string, unknown>) {
  const apiBaseUrl = values.VITE_API_BASE_URL
  let derivedSocketUrl = ''
  if (typeof apiBaseUrl === 'string') {
    try {
      const url = new URL('/ws/alerts', apiBaseUrl)
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
      derivedSocketUrl = url.href
    } catch {
      /* The schema reports an invalid API origin. */
    }
  }
  return environmentSchema.safeParse({
    apiBaseUrl,
    wsUrl: values.VITE_WS_URL || derivedSocketUrl,
    mapTileUrl: values.VITE_MAP_TILE_URL,
    mapAttribution: values.VITE_MAP_ATTRIBUTION,
    placeSearchUrl: values.VITE_PLACE_SEARCH_URL,
  })
}

export const environment = parseEnvironment(import.meta.env)
