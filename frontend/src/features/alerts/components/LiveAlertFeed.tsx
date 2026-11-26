import { useEffect, useRef, useState } from 'react'
import { Button } from '../../../components/actions/Button'
import { Checkbox } from '../../../components/forms/ChoiceFields'
import { EmptyState, InlineNotice } from '../../../components/feedback/Feedback'
import { StatusBadge } from '../../../components/presentation/StatusBadge'
import { categoryPresentation } from '../../geofences'
import { useAlertStream } from '../context/alert-stream'
import '../styles/live-alerts.scss'
export function LiveAlertFeed({
  onInspect,
}: {
  onInspect?: (vehicleId: string) => void
}) {
  const { items, protocolError } = useAlertStream(),
    [autoScroll, setAutoScroll] = useState(true)
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    if (autoScroll && list.current) list.current.scrollTop = 0
  }, [items, autoScroll])
  return (
    <div className="live-alerts">
      <div className="live-alerts__header">
        <p>
          Alerts received in this session. Use event history for missed
          crossings. Times shown in{' '}
          {Intl.DateTimeFormat().resolvedOptions().timeZone}.
        </p>
        <Checkbox
          label="Auto-scroll"
          checked={autoScroll}
          onChange={(event) => setAutoScroll(event.target.checked)}
        />
      </div>
      {protocolError && (
        <InlineNotice tone="warning">
          An unexpected alert message was discarded. Valid alerts will continue
          to appear.
        </InlineNotice>
      )}
      {items.length === 0 ? (
        <EmptyState title="No alerts received yet">
          Matching boundary alerts will appear here while you are connected.
        </EmptyState>
      ) : (
        <ol className="live-alerts__list" ref={list} aria-label="Live alerts">
          {items.map((alert) => (
            <li key={alert.eventId} className="live-alerts__item">
              <StatusBadge
                tone={alert.eventType === 'entry' ? 'success' : 'info'}
              >
                {alert.eventType === 'entry' ? 'Entry' : 'Exit'}
              </StatusBadge>
              <div>
                <strong className="font-mono">{alert.vehicleNumber}</strong>
                <p>{alert.driverName}</p>
                <p>
                  {alert.geofenceName} ·{' '}
                  {categoryPresentation[alert.category].label}
                </p>
                <span className="font-mono">
                  {alert.coordinate.latitude}, {alert.coordinate.longitude}
                </span>
              </div>
              <time dateTime={alert.timestamp}>
                {new Date(alert.timestamp).toLocaleString()}
              </time>
              {onInspect && (
                <Button
                  variant="ghost"
                  data-selection-preserve
                  onClick={() => onInspect(alert.vehicleId)}
                >
                  Inspect vehicle
                </Button>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
