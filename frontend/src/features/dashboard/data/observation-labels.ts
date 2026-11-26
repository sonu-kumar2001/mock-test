import type { StatusTone } from '../../../components/presentation/StatusBadge'
import type { VehicleObservation } from '../types/observation'
export const observationLabels = {
  loading: 'Loading position',
  unavailable: 'Position unavailable',
  unlocated: 'No location recorded',
  located: 'Located',
  stale: 'Stale position',
}

export const observationTones = {
  loading: 'neutral',
  unavailable: 'warning',
  unlocated: 'neutral',
  located: 'success',
  stale: 'warning',
} satisfies Record<VehicleObservation['state'], StatusTone>
