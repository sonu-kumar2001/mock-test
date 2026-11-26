import { StatusBadge } from '../../../components/presentation/StatusBadge'
import { ruleEventLabels, ruleSummary } from '../data/rule-presentation'
import type { AlertRule } from '../api/alert-rules'
import '../styles/alert-rule-list.scss'
export function AlertRuleList({
  rules,
  selectedId,
}: {
  rules: readonly AlertRule[]
  selectedId: string | null
}) {
  return (
    <section className="alert-rule-list" aria-label="Configured alert rules">
      <div className="alert-rule-list__columns" aria-hidden="true">
        <span>Geofence</span>
        <span>Vehicle scope</span>
        <span>Event type</span>
        <span>Status</span>
        <span>Created</span>
      </div>
      <ul className="alert-rule-list__rows">
        {rules.map((rule) => (
          <li key={rule.id}>
            <article
              aria-label={`Rule ${rule.id}`}
              className={`alert-rule-list__row${selectedId === rule.id ? ' alert-rule-list__row--selected' : ''}`}
            >
              <h3>{rule.geofenceName}</h3>
              <dl className="alert-rule-list__facts">
                <div>
                  <dt>Vehicle scope</dt>
                  <dd>{rule.vehicleNumber ?? 'All vehicles'}</dd>
                </div>
                <div>
                  <dt>Event type</dt>
                  <dd>{ruleEventLabels[rule.eventType]}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>
                    <StatusBadge tone="success">Active</StatusBadge>
                  </dd>
                </div>
                <div>
                  <dt>Created</dt>
                  <dd>
                    <time className="font-mono" dateTime={rule.createdAt}>
                      {new Date(rule.createdAt).toLocaleString()}
                    </time>
                  </dd>
                </div>
              </dl>
              <p className="alert-rule-list__summary">
                {ruleSummary(
                  rule.geofenceName,
                  rule.vehicleNumber,
                  rule.eventType,
                )}
              </p>
            </article>
          </li>
        ))}
      </ul>
    </section>
  )
}
