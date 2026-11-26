import { PageHeader } from '../components/layout/PageHeader'
import {
  ViolationHistorySection,
  type HistorySectionProps,
} from '../features/history'
export default function HistoryPage(props: HistorySectionProps) {
  return (
    <>
      <PageHeader title="Event history" />
      <ViolationHistorySection {...props} />
    </>
  )
}
