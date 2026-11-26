import { lazy, Suspense } from 'react'
import { Panel } from '../../../components/layout/Panel'
import {
  EmptyState,
  LoadingSkeleton,
} from '../../../components/feedback/Feedback'
import { StatusBadge } from '../../../components/presentation/StatusBadge'
import type { HistoryEvent, HistorySectionProps } from '../types/history'
import '../styles/history-inspector.scss'
const HistoryPointMap = lazy(() => import('./HistoryPointMap'))
export function HistoryInspector({
  event,
  mapConfig,
  viewRevision,
}: {
  event: HistoryEvent | null
  mapConfig: HistorySectionProps['mapConfig']
  viewRevision: number
}) {
  return (
    <Panel title="Event details">
      {event ? (
        <div className="history-inspector">
          <StatusBadge tone={event.eventType === 'entry' ? 'success' : 'info'}>
            {event.eventType === 'entry' ? 'Entry' : 'Exit'}
          </StatusBadge>
          <strong className="font-mono">{event.vehicleNumber}</strong>
          <p>{event.geofenceName}</p>
          <div className="history-inspector__map">
            <Suspense
              fallback={
                <LoadingSkeleton
                  label="Loading recorded crossing map"
                  rows={4}
                />
              }
            >
              <HistoryPointMap
                event={event}
                mapConfig={mapConfig}
                viewRevision={viewRevision}
              />
            </Suspense>
          </div>
          <p className="history-inspector__hint">
            Recorded crossing point. This is not the vehicle’s current position.
          </p>
          <dl>
            <div>
              <dt>Coordinates</dt>
              <dd className="font-mono">
                {event.coordinate.latitude}, {event.coordinate.longitude}
              </dd>
            </div>
            <div>
              <dt>Recorded timestamp (UTC)</dt>
              <dd>
                <time className="font-mono" dateTime={event.timestamp}>
                  {event.timestamp}
                </time>
              </dd>
            </div>
            <div>
              <dt>
                Local time ({Intl.DateTimeFormat().resolvedOptions().timeZone})
              </dt>
              <dd>{new Date(event.timestamp).toLocaleString()}</dd>
            </div>
          </dl>
        </div>
      ) : (
        <EmptyState title="Inspect a crossing">
          Select Inspect on an event to see its recorded details and location.
        </EmptyState>
      )}
    </Panel>
  )
}
