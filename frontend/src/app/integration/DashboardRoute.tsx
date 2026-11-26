import DashboardPage from '../../pages/DashboardPage'
import type { LocationEditorRequest } from '../../features/tracking'
import { LocationEditorBridge } from './LocationEditorBridge'
const renderLocationEditor = (request: LocationEditorRequest) => (
  <LocationEditorBridge {...request} />
)
export default function DashboardRoute() {
  return <DashboardPage renderLocationEditor={renderLocationEditor} />
}
