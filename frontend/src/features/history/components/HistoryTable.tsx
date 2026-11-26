import { Button } from '../../../components/actions/Button'
import { DataTable } from '../../../components/presentation/DataTable'
import { StatusBadge } from '../../../components/presentation/StatusBadge'
import type { HistoryEvent } from '../types/history'
import '../styles/history-table.scss'
export function HistoryTable({
  events,
  selectedId,
  onSelect,
}: {
  events: readonly HistoryEvent[]
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  return (
    <div className="history-table">
      <DataTable caption="Historical geofence events">
        <thead>
          <tr>
            <th scope="col">Event</th>
            <th scope="col">Vehicle</th>
            <th scope="col">Geofence</th>
            <th scope="col">Recorded time</th>
            <th scope="col">Coordinates</th>
            <th scope="col">Details</th>
          </tr>
        </thead>
        <tbody>
          {events.map((event) => (
            <tr
              key={event.id}
              data-selection-preserve={selectedId === event.id ? '' : undefined}
              className={
                selectedId === event.id ? 'history-table__row--selected' : ''
              }
            >
              <td>
                <StatusBadge
                  tone={event.eventType === 'entry' ? 'success' : 'info'}
                >
                  {event.eventType === 'entry' ? 'Entry' : 'Exit'}
                </StatusBadge>
              </td>
              <td className="font-mono">{event.vehicleNumber}</td>
              <td>{event.geofenceName}</td>
              <td>
                <time
                  className="font-mono"
                  dateTime={event.timestamp}
                  title={event.timestamp}
                >
                  {new Date(event.timestamp).toLocaleString()}
                </time>
              </td>
              <td className="font-mono">
                {event.coordinate.latitude}, {event.coordinate.longitude}
              </td>
              <td>
                <Button
                  variant="ghost"
                  aria-label={`Inspect event ${event.id}`}
                  aria-pressed={selectedId === event.id}
                  data-selection-preserve
                  onClick={() => onSelect(event.id)}
                >
                  Inspect
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
    </div>
  )
}
