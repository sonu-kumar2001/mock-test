import {
  isCancelledError,
  QueryCache,
  type QueryKey,
} from '@tanstack/react-query'
import type { ToastMessage } from '../../components/feedback/toast-context'
import { RequestError } from '../../lib/http/errors'
import { alertRuleKeys } from '../../features/alerts'
import { geofenceKeys } from '../../features/geofences'
import { historyKeys } from '../../features/history'
import { trackingKeys } from '../../features/tracking'
import { vehicleKeys } from '../../features/vehicles'

const readGroups = [
  { key: trackingKeys.all, label: 'Vehicle locations' },
  { key: vehicleKeys.all, label: 'Vehicles' },
  { key: geofenceKeys.all, label: 'Geofences' },
  { key: alertRuleKeys.all, label: 'Alert rules' },
  { key: historyKeys.all, label: 'History' },
]

function readGroup(key: QueryKey, queryHash: string) {
  const group = readGroups.find(({ key: prefix }) =>
    prefix.every((value, index) => key[index] === value),
  )
  return {
    id: group ? JSON.stringify(group.key) : queryHash,
    label: group?.label ?? 'Content',
  }
}

export function createNotifyingQueryCache(
  notify: (toast: ToastMessage) => void,
) {
  const failures = new Map<string, Set<string>>()
  const clearFailure = (key: QueryKey, queryHash: string) => {
    const { id } = readGroup(key, queryHash)
    const failedQueries = failures.get(id)
    failedQueries?.delete(queryHash)
    if (failedQueries?.size === 0) failures.delete(id)
  }
  const cache = new QueryCache({
    onError: (error, query) => {
      if (isCancelledError(error)) return
      if (error instanceof RequestError && error.kind === 'cancelled') return
      const { id, label } = readGroup(query.queryKey, query.queryHash)
      const failedQueries = failures.get(id)
      if (failedQueries) {
        failedQueries.add(query.queryHash)
        return
      }
      // Shared queries and fleet polling report one incident until the failed
      // reads recover or leave the cache, not one notification per observer.
      failures.set(id, new Set([query.queryHash]))
      const detail =
        error instanceof RequestError
          ? error.message
          : 'Try again using the refresh control.'
      notify({
        tone: 'danger',
        message: `${label} could not refresh. ${detail}`,
      })
    },
    onSuccess: (_data, query) => clearFailure(query.queryKey, query.queryHash),
  })
  cache.subscribe((event) => {
    if (event.type !== 'removed') return
    const queryKey: unknown = event.query.queryKey
    if (Array.isArray(queryKey)) clearFailure(queryKey, event.query.queryHash)
  })
  return cache
}
