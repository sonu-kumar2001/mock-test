import { useState, type PropsWithChildren } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { useToast } from '../../components/feedback/toast-context'
import { createQueryClient } from '../../lib/query/client'
import { createReadScheduler } from '../../lib/query/read-scheduler'
import { createHttpClient } from '../../lib/http/client'
import { ApiContext } from '../../lib/http/context'
import { createPlaceSearchClient } from '../../lib/http/place-search'
import { PlaceSearchContext } from '../../lib/http/place-search-context'
import { environment } from '../../config/environment'
import { AlertStreamBridge } from '../integration/AlertStreamBridge'
import { createNotifyingQueryCache } from '../integration/query-notifications'
export function AppProviders({ children }: PropsWithChildren) {
  const notify = useToast()
  const [queryClient] = useState(() =>
    createQueryClient({
      queryCache: createNotifyingQueryCache(notify),
    }),
  )
  const [api] = useState(() => {
    if (!environment.success) throw new Error('Invalid API configuration')
    return {
      request: createHttpClient(environment.data.apiBaseUrl),
      scheduleRead: createReadScheduler(4),
    }
  })
  const [searchPlaces] = useState(() => {
    if (!environment.success)
      throw new Error('Invalid place search configuration')
    return createPlaceSearchClient(
      environment.data.placeSearchUrl,
      createReadScheduler(1),
    )
  })
  if (!environment.success) return null
  return (
    <QueryClientProvider client={queryClient}>
      <ApiContext value={api}>
        <PlaceSearchContext value={searchPlaces}>
          <AlertStreamBridge url={environment.data.wsUrl}>
            {children}
          </AlertStreamBridge>
        </PlaceSearchContext>
      </ApiContext>
    </QueryClientProvider>
  )
}
