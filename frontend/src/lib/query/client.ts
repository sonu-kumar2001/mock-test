import { QueryClient, type QueryCache } from '@tanstack/react-query'
import { shouldRetryRead } from '../http/errors'

export function createQueryClient(options: { queryCache?: QueryCache } = {}) {
  return new QueryClient({
    ...options,
    defaultOptions: {
      queries: { staleTime: 30_000, gcTime: 300_000, retry: shouldRetryRead },
      mutations: { retry: false },
    },
  })
}
