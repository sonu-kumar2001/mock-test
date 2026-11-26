import { useCallback, type PropsWithChildren } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  AlertStreamProvider,
  alertRuleKeys,
  type LiveAlert,
} from '../../features/alerts'
import { trackingKeys } from '../../features/tracking'
import { vehicleKeys } from '../../features/vehicles'
import { geofenceKeys } from '../../features/geofences'
import { historyKeys } from '../../features/history'
export function AlertStreamBridge({
  url,
  children,
}: PropsWithChildren<{ url: string }>) {
  const client = useQueryClient()
  const onAlert = useCallback(
    (alert: LiveAlert) => {
      void client.invalidateQueries({
        queryKey: trackingKeys.current(alert.vehicleId),
      })
      void client.invalidateQueries({ queryKey: historyKeys.all })
    },
    [client],
  )
  const onReconnect = useCallback(() => {
    void client.invalidateQueries({ queryKey: alertRuleKeys.all })
    void client.invalidateQueries({ queryKey: vehicleKeys.all })
    void client.invalidateQueries({ queryKey: geofenceKeys.all })
    void client.invalidateQueries({ queryKey: trackingKeys.all })
    void client.invalidateQueries({ queryKey: historyKeys.all })
  }, [client])
  return (
    <AlertStreamProvider url={url} onAlert={onAlert} onReconnect={onReconnect}>
      {children}
    </AlertStreamProvider>
  )
}
