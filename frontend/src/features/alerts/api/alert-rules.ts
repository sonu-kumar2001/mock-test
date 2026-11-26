import type { ApiDependencies } from '../../../lib/http/context'
import {
  alertRuleCommand,
  alertRulesResponseSchema,
  configuredRuleSchema,
  type AlertRuleDraft,
} from '../schemas/alert-rule'
export type AlertRuleFilters = { geofenceId: string; vehicleId: string }
export const alertRuleKeys = {
  all: ['alerts', 'rules'] as const,
  list: (filters: AlertRuleFilters) => ['alerts', 'rules', filters] as const,
}
export async function listAlertRules(
  request: ApiDependencies['request'],
  signal: AbortSignal,
  filters: AlertRuleFilters,
) {
  const params = new URLSearchParams()
  if (filters.geofenceId) params.set('geofence_id', filters.geofenceId)
  if (filters.vehicleId) params.set('vehicle_id', filters.vehicleId)
  const query = params.size ? `?${params.toString()}` : ''
  const response = await request(`/alerts${query}`, alertRulesResponseSchema, {
    signal,
  })
  return response.alerts.map((rule) => ({
    id: rule.alert_id,
    geofenceId: rule.geofence_id,
    geofenceName: rule.geofence_name,
    vehicleId: rule.vehicle_id ?? null,
    vehicleNumber: rule.vehicle_number ?? null,
    eventType: rule.event_type,
    status: rule.status,
    createdAt: rule.created_at,
  }))
}
export type AlertRule = Awaited<ReturnType<typeof listAlertRules>>[number]
export function configureAlertRule(
  request: ApiDependencies['request'],
  draft: AlertRuleDraft,
) {
  return request('/alerts/configure', configuredRuleSchema, {
    method: 'POST',
    body: alertRuleCommand(draft),
  })
}
