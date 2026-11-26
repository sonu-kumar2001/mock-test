import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApi } from '../../../lib/http/context'
import { alertRuleKeys, configureAlertRule } from '../api/alert-rules'
import type { AlertRuleDraft } from '../schemas/alert-rule'
export function useConfigureAlertRule() {
  const { request } = useApi(),
    client = useQueryClient()
  return useMutation({
    mutationFn: (draft: AlertRuleDraft) => configureAlertRule(request, draft),
    retry: false,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: alertRuleKeys.all })
    },
  })
}
