import { OperationsLayout } from '../../components/layout/OperationsLayout'
import { AlertConnectionStatus } from '../../features/alerts'
export function OperationsShell() {
  return <OperationsLayout status={<AlertConnectionStatus />} />
}
