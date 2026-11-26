import type { RuleEventType } from '../schemas/alert-rule'
export const ruleEventLabels = {
  entry: 'Entry only',
  exit: 'Exit only',
  both: 'Entry & exit',
} satisfies Record<RuleEventType, string>
export const ruleEventOptions = Object.entries(ruleEventLabels).map(
  ([value, label]) => ({ value, label }),
)
export function ruleSummary(
  geofence: string,
  vehicle: string | null,
  eventType: RuleEventType,
) {
  const action = { entry: 'enters', exit: 'exits', both: 'enters or exits' }[
    eventType
  ]
  return `Notify when ${vehicle ?? 'any registered vehicle'} ${action} ${geofence}.`
}
