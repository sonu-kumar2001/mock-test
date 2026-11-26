import { lazy, Suspense } from 'react'
import type { ReactNode } from 'react'
import type { Coordinate } from '../../types/coordinate'
import { LoadingSkeleton } from '../feedback/Feedback'
export type BaseMapProps = {
  center: Coordinate
  zoom?: number
  searchable?: boolean
  size?: 'default' | 'compact'
  viewRevision?: number
  tileUrl: string
  attribution: string
  fitCoordinates?: readonly Coordinate[]
  label?: string
  onBackgroundClick?: () => void
  children?: ReactNode
}
const MapCanvas = lazy(() => import('./MapCanvas'))
export function BaseMap(props: BaseMapProps) {
  return (
    <Suspense fallback={<LoadingSkeleton label="Loading map" rows={5} />}>
      <MapCanvas {...props} />
    </Suspense>
  )
}
