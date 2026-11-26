import { BaseMap } from '../../../components/map/BaseMap'
import { VehicleMarker } from '../../../components/map/VehicleMarker'
import type { HistoryEvent, HistorySectionProps } from '../types/history'
export default function HistoryPointMap({
  event,
  mapConfig,
  viewRevision,
}: {
  event: HistoryEvent
  mapConfig: HistorySectionProps['mapConfig']
  viewRevision: number
}) {
  return (
    <BaseMap
      center={event.coordinate}
      zoom={14}
      size="compact"
      viewRevision={viewRevision}
      fitCoordinates={[event.coordinate]}
      label="Recorded crossing location"
      {...mapConfig}
    >
      <VehicleMarker
        coordinate={event.coordinate}
        label="Recorded crossing"
        selected
      />
    </BaseMap>
  )
}
