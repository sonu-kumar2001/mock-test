import { PageHeader } from '../components/layout/PageHeader'
import {
  VehicleRegistrySection,
  type VehicleRegistryProps,
} from '../features/vehicles'
export default function VehiclesPage(props: VehicleRegistryProps) {
  return (
    <>
      <PageHeader title="Vehicles" />
      <VehicleRegistrySection {...props} />
    </>
  )
}
