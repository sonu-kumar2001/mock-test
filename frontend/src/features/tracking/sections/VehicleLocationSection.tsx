import { useState } from 'react'
import { Dialog } from '../../../components/overlays/Dialog'
import { InlineNotice } from '../../../components/feedback/Feedback'
import { Button } from '../../../components/actions/Button'
import { useActiveView } from '../../../lib/query/useActiveView'
import { VehicleLocationForm } from '../components/VehicleLocationForm'
import { useFleetLocations } from '../hooks/useFleetLocations'
import type {
  CurrentLocationState,
  LocationBoundaries,
  LocationEditorRequest,
} from '../types/location-editor'
type DiscardAction = { type: 'close' } | { type: 'switch'; id: string }
export function VehicleLocationSection({
  vehicles,
  selectedVehicleId,
  initialCoordinate,
  mapConfig,
  onClose,
  onAccepted,
  zones,
  zonesLoading,
  zonesError,
}: LocationEditorRequest & LocationBoundaries) {
  const [vehicleId, setVehicleId] = useState(selectedVehicleId ?? ''),
    [dirty, setDirty] = useState(false),
    [submitting, setSubmitting] = useState(false),
    [discardAction, setDiscardAction] = useState<DiscardAction | null>(null)
  const active = useActiveView(),
    positions = useFleetLocations(vehicleId ? [vehicleId] : []),
    query = positions[0]
  let state: CurrentLocationState = vehicleId ? 'loading' : 'none'
  if (query?.data) state = 'current'
  if (query?.isError) state = 'unavailable'
  if (query?.data && (query.isError || !active)) state = 'stale'
  const requestClose = () => {
    if (submitting) return
    if (dirty) setDiscardAction({ type: 'close' })
    else onClose()
  }
  const requestSwitch = (id: string) => {
    if (submitting || id === vehicleId) return
    if (dirty) setDiscardAction({ type: 'switch', id })
    else setVehicleId(id)
  }
  return (
    <Dialog
      open
      title="Record vehicle location"
      placement="end"
      size="wide"
      onClose={requestClose}
    >
      {discardAction && (
        <div className="location-discard" role="alert">
          <InlineNotice tone="warning">
            <p>Discard these location changes?</p>
            <div className="location-discard__actions">
              <Button
                variant="secondary"
                disabled={submitting}
                autoFocus
                onClick={() => setDiscardAction(null)}
              >
                Keep editing
              </Button>
              <Button
                onClick={() => {
                  if (submitting) return
                  const action = discardAction
                  setDiscardAction(null)
                  setDirty(false)
                  if (action.type === 'close') onClose()
                  else setVehicleId(action.id)
                }}
              >
                Discard changes
              </Button>
            </div>
          </InlineNotice>
        </div>
      )}
      <VehicleLocationForm
        key={vehicleId}
        vehicles={vehicles}
        selectedVehicleId={vehicleId || null}
        initialCoordinate={
          vehicleId === selectedVehicleId ? initialCoordinate : null
        }
        mapConfig={mapConfig}
        currentPosition={query?.data}
        positionState={state}
        lastReadAt={query?.dataUpdatedAt ?? 0}
        onRefresh={() => {
          if (query) void query.refetch()
        }}
        onVehicleChange={requestSwitch}
        onDirtyChange={setDirty}
        onSubmittingChange={setSubmitting}
        onAccepted={onAccepted}
        zones={zones}
        zonesLoading={zonesLoading}
        zonesError={zonesError}
      />
    </Dialog>
  )
}
