import { useQuery } from '@tanstack/react-query'
import { useApi } from '../../../lib/http/context'
import { useActiveView } from '../../../lib/query/useActiveView'
import {
  historyKeys,
  readHistory,
  historyCountParameters,
} from '../api/history'
export function useCrossingCount() {
  const { request } = useApi(),
    active = useActiveView()
  return useQuery({
    queryKey: historyKeys.count,
    queryFn: ({ signal }) =>
      readHistory(request, signal, historyCountParameters),
    select: (page) => page.totalCount,
    enabled: active,
    staleTime: 10_000,
    refetchInterval: active ? 10_000 : false,
    refetchOnReconnect: 'always',
    refetchOnWindowFocus: 'always',
  })
}
