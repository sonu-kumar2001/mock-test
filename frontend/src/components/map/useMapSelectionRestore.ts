import { useEffect, useRef } from 'react'
import { useMap } from 'react-leaflet'

type ViewSnapshot = { center: [number, number]; zoom: number }

export function useMapSelectionRestore(selected: boolean) {
  const map = useMap()
  const previousView = useRef<ViewSnapshot | null>(null)
  useEffect(() => {
    if (selected) {
      if (previousView.current) return
      map.stop()
      const center = map.getCenter()
      previousView.current = {
        center: [center.lat, center.lng],
        zoom: map.getZoom(),
      }
      return
    }
    const snapshot = previousView.current
    if (!snapshot) return
    previousView.current = null
    map.stop()
    map.setView(snapshot.center, snapshot.zoom, { animate: false })
  }, [map, selected])
}
