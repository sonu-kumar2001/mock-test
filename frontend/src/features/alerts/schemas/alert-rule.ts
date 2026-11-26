import { z } from 'zod'
import { timeNsSchema, timestampSchema } from '../../../lib/http/wire-schemas'
const referenceId = z
  .string()
  .trim()
  .min(1, 'Choose a reference')
  .refine(
    (value) => !value.includes('\0'),
    'Remove the unsupported null character',
  )
export const ruleEventSchema = z.enum(['entry', 'exit', 'both'])
export const alertRuleDraftSchema = z.object({
  geofenceId: referenceId,
  vehicleId: z.union([z.literal(''), referenceId]),
  eventType: ruleEventSchema,
})
const ruleScopeSchema = z.object({
  alert_id: z.string().min(1),
  geofence_id: z.string().min(1),
  vehicle_id: z.string().min(1).optional(),
  event_type: ruleEventSchema,
  status: z.literal('active'),
})
export const configuredRuleSchema = ruleScopeSchema.extend({
  time_ns: timeNsSchema,
})
export const alertRuleSchema = ruleScopeSchema
  .extend({
    geofence_name: z.string(),
    vehicle_number: z.string().optional(),
    created_at: timestampSchema,
  })
  .refine(
    (rule) =>
      (rule.vehicle_id === undefined) === (rule.vehicle_number === undefined),
    'Vehicle identity fields must share the same scope',
  )
export const alertRulesResponseSchema = z.object({
  alerts: z.array(alertRuleSchema),
  time_ns: timeNsSchema,
})
export type AlertRuleDraft = z.infer<typeof alertRuleDraftSchema>
export type RuleEventType = z.infer<typeof ruleEventSchema>
export function alertRuleCommand(draft: AlertRuleDraft) {
  return {
    geofence_id: draft.geofenceId,
    ...(draft.vehicleId ? { vehicle_id: draft.vehicleId } : {}),
    event_type: draft.eventType,
  }
}
