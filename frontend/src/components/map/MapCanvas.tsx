import { useEffect, useRef, useState } from 'react'
import { MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { toLeafletPair } from '../../lib/coordinates'
import { InlineNotice } from '../feedback/Feedback'
import { useErrorToast } from '../feedback/useErrorToast'
import { MapOverlay } from './MapOverlay'
import { MapControls } from './MapControls'
import { MapLocationSearch } from './MapLocationSearch'
import type { PlaceSearchResult } from '../../lib/http/place-search'
import type { BaseMapProps } from './BaseMap'
import 'leaflet/dist/leaflet.css'
import './map.scss'
function Viewport({
  center,
  zoom,
  viewRevision,
}: Pick<BaseMapProps, 'center' | 'viewRevision'> & { zoom: number }) {
  const map = useMap()
  const appliedView = useRef<string | null>(null)
  useEffect(() => {
    const request = `${center.latitude}:${center.longitude}:${zoom}:${viewRevision}`
    // Replaying mount effects must not overwrite a feature's initial fit or
    // the viewport captured before focusing a selection.
    if (appliedView.current === request) return
    appliedView.current = request
    map.setView([center.latitude, center.longitude], zoom, { animate: false })
  }, [map, center.latitude, center.longitude, zoom, viewRevision])
  useEffect(() => {
    const observer = new ResizeObserver(() =>
      map.invalidateSize({ animate: false }),
    )
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map])
  return null
}
function BackgroundClick({ onClick }: { onClick: () => void }) {
  useMapEvents({ click: onClick })
  return null
}
function SearchViewport({
  selection,
}: {
  selection: { place: PlaceSearchResult } | null
}) {
  const map = useMap()
  useEffect(() => {
    if (!selection) return
    const { place } = selection
    map.stop()
    if (place.bounds) {
      map.fitBounds(
        [
          toLeafletPair(place.bounds.southWest),
          toLeafletPair(place.bounds.northEast),
        ],
        {
          padding: [24, 24],
          maxZoom: 16,
          animate: false,
        },
      )
    } else {
      map.setView(toLeafletPair(place.coordinate), 14, { animate: false })
    }
  }, [map, selection])
  return null
}
function Tiles({ url, attribution }: { url: string; attribution: string }) {
  const [failed, setFailed] = useState(false)
  useErrorToast(
    failed
      ? 'Map tiles could not load. Retry tiles or use coordinate entry.'
      : null,
  )
  const layer = useRef<import('leaflet').TileLayer>(null)
  return (
    <>
      <TileLayer
        ref={layer}
        url={url}
        attribution={attribution}
        eventHandlers={{ tileerror: () => setFailed(true) }}
      />
      {failed && (
        <MapOverlay className="base-map__notice">
          <InlineNotice tone="warning">
            Map tiles could not load. Coordinates and map controls remain
            available.{' '}
            <button
              type="button"
              onClick={() => {
                setFailed(false)
                layer.current?.redraw()
              }}
            >
              Retry tiles
            </button>
          </InlineNotice>
        </MapOverlay>
      )}
    </>
  )
}
export default function MapCanvas({
  center,
  zoom = 12,
  searchable = false,
  size = 'default',
  viewRevision = 0,
  tileUrl,
  attribution,
  label = 'Fleet map',
  fitCoordinates = [],
  onBackgroundClick,
  children,
}: BaseMapProps) {
  const [searchSelection, setSearchSelection] = useState<{
    place: PlaceSearchResult
  } | null>(null)
  // Zoom transitions must not outlive a closing native-dialog map.
  return (
    <div
      className={`base-map${size === 'compact' ? ' base-map--compact' : ''}`}
      role="region"
      aria-label={label}
      data-selection-preserve
    >
      {searchable && (
        <MapLocationSearch
          onSelect={(place) => setSearchSelection({ place })}
        />
      )}
      <MapContainer
        center={toLeafletPair(center)}
        zoom={zoom}
        zoomControl={false}
        zoomAnimation={false}
        scrollWheelZoom={false}
        className="base-map__canvas"
      >
        <Viewport center={center} zoom={zoom} viewRevision={viewRevision} />
        <SearchViewport selection={searchSelection} />
        {onBackgroundClick && <BackgroundClick onClick={onBackgroundClick} />}
        <Tiles key={tileUrl} url={tileUrl} attribution={attribution} />
        <MapControls fitCoordinates={fitCoordinates} />
        {children}
      </MapContainer>
    </div>
  )
}
