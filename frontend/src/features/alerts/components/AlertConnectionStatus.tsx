import { RefreshCw } from 'lucide-react'
import { StatusBadge } from '../../../components/presentation/StatusBadge'
import { IconButton } from '../../../components/actions/Button'
import { useAlertStream } from '../context/alert-stream'
const labels = {
  connecting: 'Connecting alerts',
  connected: 'Alerts connected',
  reconnecting: 'Reconnecting alerts',
  disconnected: 'Alerts offline',
  stopped: 'Alerts disconnected',
}
export function AlertConnectionStatus() {
  const { status, reconnect } = useAlertStream()
  return (
    <div className="alert-connection">
      <StatusBadge tone={status === 'connected' ? 'success' : 'warning'}>
        {labels[status]}
      </StatusBadge>
      {status !== 'connected' && (
        <IconButton
          label="Reconnect alerts"
          variant="ghost"
          onClick={reconnect}
        >
          <RefreshCw aria-hidden="true" />
        </IconButton>
      )}
    </div>
  )
}
