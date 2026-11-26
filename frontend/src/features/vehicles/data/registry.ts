import type { StatusTone } from '../../../components/presentation/StatusBadge'
import type { VehicleRegistryRow } from '../types/registry-row'
export const vehiclePositionPresentation = {
  loading: { label: 'Loading position', tone: 'neutral' },
  unavailable: { label: 'Position unavailable', tone: 'warning' },
  unlocated: { label: 'No location recorded', tone: 'neutral' },
  located: { label: 'Located', tone: 'success' },
  stale: { label: 'Stale position', tone: 'warning' },
} satisfies Record<
  VehicleRegistryRow['state'],
  { label: string; tone: StatusTone }
>
export type VehicleLocationFilter = 'all' | 'located' | 'unlocated'
export function filterRegistry(
  rows: readonly VehicleRegistryRow[],
  search: string,
  filter: VehicleLocationFilter,
) {
  const term = search.trim().toLowerCase()
  return rows.filter((row) => {
    const matchesText = `${row.vehicle.vehicleNumber} ${row.vehicle.driverName}`
      .toLowerCase()
      .includes(term)
    if (!matchesText) return false
    if (filter === 'located') return Boolean(row.location)
    if (filter === 'unlocated') return row.location === null
    return true
  })
}
