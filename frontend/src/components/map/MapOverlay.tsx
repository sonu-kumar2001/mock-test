import { useEffect, useRef, type ComponentProps } from 'react'
import { DomEvent } from 'leaflet'
// Map controls must not also place a location or add a polygon vertex.
export function MapOverlay(props: ComponentProps<'div'>) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    DomEvent.disableClickPropagation(element)
    DomEvent.disableScrollPropagation(element)
    return () => {
      DomEvent.off(element)
    }
  }, [])
  return <div {...props} ref={ref} />
}
