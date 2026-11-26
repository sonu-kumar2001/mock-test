import { PageHeader } from '../components/layout/PageHeader'
import {
  GeofenceManagementSection,
  type GeofenceMapFleet,
} from '../features/geofences'

export default function GeofencesPage({ fleet }: { fleet: GeofenceMapFleet }) {
  return (
    <>
      <PageHeader title="Geofences" />
      <GeofenceManagementSection fleet={fleet} />
    </>
  )
}
