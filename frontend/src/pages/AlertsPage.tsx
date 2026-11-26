import { PageHeader } from '../components/layout/PageHeader'
import { Panel } from '../components/layout/Panel'
import {
  AlertRulesSection,
  LiveAlertFeed,
  type AlertRuleReferences,
} from '../features/alerts'
export default function AlertsPage({
  references,
}: {
  references: AlertRuleReferences
}) {
  return (
    <>
      <PageHeader title="Alert rules" />
      <div className="grid gap-lg">
        <AlertRulesSection references={references} />
        <Panel title="Live alerts">
          <LiveAlertFeed />
        </Panel>
      </div>
    </>
  )
}
