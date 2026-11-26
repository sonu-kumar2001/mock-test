import { z } from 'zod'
import { RequestError } from './errors'

const errorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
  time_ns: z.string().regex(/^\d+$/),
})
type RequestOptions = {
  method?: 'GET' | 'POST'
  body?: unknown
  signal?: AbortSignal
}

export function createHttpClient(baseUrl: string) {
  return async function request<T>(
    path: string,
    schema: z.ZodType<T>,
    options: RequestOptions = {},
  ): Promise<T> {
    if (!path.startsWith('/') || path.startsWith('//'))
      throw new RequestError(
        'protocol',
        'Request path must be relative to the API origin.',
      )
    const timeout = AbortSignal.timeout(10_000)
    const signal = options.signal
      ? AbortSignal.any([options.signal, timeout])
      : timeout
    try {
      const response = await fetch(new URL(path, baseUrl), {
        method: options.method ?? 'GET',
        signal,
        headers:
          options.body === undefined
            ? { Accept: 'application/json' }
            : {
                Accept: 'application/json',
                'Content-Type': 'application/json',
              },
        ...(options.body === undefined
          ? {}
          : { body: JSON.stringify(options.body) }),
      })
      let payload: unknown
      try {
        payload = await response.json()
      } catch {
        if (signal.aborted) throw signal.reason
        throw new RequestError('protocol', 'The server returned invalid JSON.')
      }
      if (!response.ok) {
        const parsed = errorSchema.safeParse(payload)
        if (!parsed.success)
          throw new RequestError(
            'protocol',
            'The server returned an invalid error response.',
            response.status,
          )
        throw new RequestError(
          'http',
          parsed.data.error.message,
          response.status,
          parsed.data.error.code,
          parsed.data.time_ns,
        )
      }
      const parsed = schema.safeParse(payload)
      if (!parsed.success)
        throw new RequestError(
          'protocol',
          'The server response did not match the expected contract.',
        )
      return parsed.data
    } catch (error) {
      if (options.signal?.aborted)
        throw new RequestError('cancelled', 'Request cancelled.')
      if (timeout.aborted)
        throw new RequestError('timeout', 'The request timed out. Try again.')
      if (error instanceof RequestError) throw error
      throw new RequestError(
        'network',
        'Unable to reach the server. Check your connection and try again.',
      )
    }
  }
}
