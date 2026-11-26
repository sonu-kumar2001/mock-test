import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useApi } from '../../../lib/http/context'
import { useActiveView } from '../../../lib/query/useActiveView'
import { historyKeys, readHistory } from '../api/history'
import type { HistoryParameters } from '../types/history'
export function useHistory(parameters: HistoryParameters | null) {
  const { request } = useApi(),
    active = useActiveView()
  return useQuery({
    queryKey: parameters
      ? historyKeys.page(parameters)
      : [...historyKeys.all, 'invalid'],
    queryFn: ({ signal }) => {
      if (!parameters) throw new Error('Invalid history filters')
      return readHistory(request, signal, parameters)
    },
    enabled: parameters !== null && active,
    placeholderData: keepPreviousData,
    staleTime: 10_000,
    refetchOnReconnect: 'always',
    refetchOnWindowFocus: 'always',
  })
}
