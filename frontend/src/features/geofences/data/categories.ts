import type { Geofence } from '../api/geofences'
export const categoryPresentation: Record<
  Geofence['category'],
  { label: string; color: string }
> = {
  delivery_zone: { label: 'Delivery zone', color: '#146337' },
  restricted_zone: { label: 'Restricted zone', color: '#ba1a1a' },
  toll_zone: { label: 'Toll zone', color: '#794900' },
  customer_area: { label: 'Customer area', color: '#1b3b8a' },
}
