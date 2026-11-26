import {
  useEffect,
  useReducer,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react'
import { startSocketClient } from '../../../lib/realtime/socket-client'
import { useToast } from '../../../components/feedback/toast-context'
import { parseLiveAlert, type LiveAlert } from '../schemas/live-alert'
import { AlertStreamContext } from '../context/alert-stream'
import {
  createAlertLedger,
  initialStreamState,
  streamReducer,
} from '../context/stream-state'
export function AlertStreamProvider({
  url,
  onAlert,
  onReconnect,
  children,
}: PropsWithChildren<{
  url: string
  onAlert: (alert: LiveAlert) => void
  onReconnect: () => void
}>) {
  const [state, dispatch] = useReducer(streamReducer, initialStreamState)
  const [ledger] = useState(createAlertLedger)
  const connection = useRef<ReturnType<typeof startSocketClient> | null>(null)
  const incidents = useRef({ connection: false, protocol: false })
  const notify = useToast()
  useEffect(() => {
    let mounted = true
    const client = startSocketClient({
      url,
      onStatus: (status) => {
        if (!mounted) return
        dispatch({ type: 'status', status })
        if (status === 'connected') {
          incidents.current.connection = false
          incidents.current.protocol = false
        }
        if (
          (status === 'reconnecting' || status === 'disconnected') &&
          !incidents.current.connection
        ) {
          incidents.current.connection = true
          notify({
            tone: 'danger',
            message:
              'Live alerts are disconnected. Reconnection is automatic when online. Check history for missed events.',
          })
        }
      },
      onReconnect: () => {
        if (mounted) onReconnect()
      },
      onMessage: (raw) => {
        if (!mounted) return
        const alert = parseLiveAlert(raw)
        if (!alert) {
          dispatch({ type: 'protocol-error' })
          if (!incidents.current.protocol) {
            incidents.current.protocol = true
            notify({
              tone: 'danger',
              message:
                'A live alert could not be read. Check history for saved events.',
            })
          }
          return
        }
        incidents.current.protocol = false
        if (!ledger.accept(alert.eventId)) return
        dispatch({ type: 'alert', alert })
        notify({
          title: 'Geofence alert',
          message: `${alert.vehicleNumber} ${alert.eventType === 'entry' ? 'entered' : 'exited'} ${alert.geofenceName}.`,
        })
        onAlert(alert)
      },
    })
    connection.current = client
    return () => {
      mounted = false
      client.stop()
      connection.current = null
    }
  }, [url, onAlert, onReconnect, notify, ledger])
  return (
    <AlertStreamContext
      value={{ ...state, reconnect: () => connection.current?.reconnect() }}
    >
      {children}
    </AlertStreamContext>
  )
}
