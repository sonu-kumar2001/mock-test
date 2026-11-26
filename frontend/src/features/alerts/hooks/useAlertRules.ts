import { useQuery } from '@tanstack/react-query'
import { useApi } from '../../../lib/http/context'
import {
  alertRuleKeys,
  listAlertRules,
  type AlertRuleFilters,
} from '../api/alert-rules'
export function useAlertRules(filters: AlertRuleFilters) {
  const { request } = useApi()
  return useQuery({
    queryKey: alertRuleKeys.list(filters),
    queryFn: ({ signal }) => listAlertRules(request, signal, filters),
    staleTime: 30_000,
  })
}
