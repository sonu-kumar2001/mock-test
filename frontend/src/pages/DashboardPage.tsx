import type { ReactNode } from 'react'
import type { LocationEditorRequest } from '../features/tracking'
import { PageHeader } from '../components/layout/PageHeader'
import { DashboardOverviewSection } from '../features/dashboard'

export default function DashboardPage({
  renderLocationEditor,
}: {
  renderLocationEditor: (request: LocationEditorRequest) => ReactNode
}) {
  return (
    <>
      <PageHeader title="Dashboard" />
      <DashboardOverviewSection renderLocationEditor={renderLocationEditor} />
    </>
  )
}
