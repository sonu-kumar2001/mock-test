import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { Search, X } from 'lucide-react'
import { PlaceSearchContext } from '../../lib/http/place-search-context'
import type {
  PlaceSearch,
  PlaceSearchResult,
} from '../../lib/http/place-search'
import { RequestError } from '../../lib/http/errors'
import { useToast } from '../feedback/toast-context'
import { Button, IconButton } from '../actions/Button'
import { Field, TextInput } from '../forms/Field'
import './map-location-search.scss'

type SearchState =
  | { status: 'idle' | 'loading' | 'empty' }
  | { status: 'results'; places: readonly PlaceSearchResult[] }
  | { status: 'error'; message: string }
  | { status: 'selected'; name: string }
type Props = { onSelect: (place: PlaceSearchResult) => void }

function statusMessage(state: SearchState) {
  if (state.status === 'loading') return 'Searching for locations…'
  if (state.status === 'empty')
    return 'No places found. Try adding a city or postcode.'
  if (state.status === 'results')
    return `${state.places.length} locations found. Choose a result to move the map.`
  if (state.status === 'selected') return `Map moved to ${state.name}.`
  return ''
}

function LocationSearchControl({
  searchPlaces,
  onSelect,
}: Props & { searchPlaces: PlaceSearch }) {
  const [query, setQuery] = useState('')
  const [state, setState] = useState<SearchState>({ status: 'idle' })
  const input = useRef<HTMLInputElement>(null)
  const pending = useRef<AbortController | null>(null)
  const requestNumber = useRef(0)
  const resultsId = useId()
  const notify = useToast()
  const cancel = useCallback(() => {
    requestNumber.current += 1
    pending.current?.abort()
    pending.current = null
  }, [])
  useEffect(() => () => cancel(), [cancel])

  const search = async () => {
    if (pending.current) return
    cancel()
    const number = requestNumber.current
    const controller = new AbortController()
    pending.current = controller
    setState({ status: 'loading' })
    try {
      const places = await searchPlaces(query, controller.signal)
      if (controller.signal.aborted || number !== requestNumber.current) return
      setState(
        places.length ? { status: 'results', places } : { status: 'empty' },
      )
    } catch (error) {
      if (controller.signal.aborted || number !== requestNumber.current) return
      if (error instanceof RequestError && error.kind === 'cancelled') return
      const message =
        error instanceof RequestError
          ? error.message
          : 'Location search failed. Try again.'
      setState({ status: 'error', message })
      notify({ tone: 'danger', message })
    } finally {
      if (number === requestNumber.current) pending.current = null
    }
  }
  const choose = (place: PlaceSearchResult) => {
    cancel()
    onSelect(place)
    setQuery(place.name.slice(0, 200))
    setState({ status: 'selected', name: place.name })
    input.current?.focus()
  }
  return (
    <div
      className="map-location-search"
      role="search"
      aria-label="Find a map location"
      aria-busy={state.status === 'loading'}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && state.status !== 'idle') {
          event.preventDefault()
          event.stopPropagation()
          cancel()
          setState({ status: 'idle' })
          input.current?.focus()
        }
      }}
    >
      <Field
        label="Search location"
        hint="Find a city, address or landmark, then continue drawing or choosing a point on the map."
        error={state.status === 'error' ? state.message : ''}
      >
        {(props) => (
          <div className="map-location-search__controls">
            <TextInput
              {...props}
              ref={input}
              role="searchbox"
              value={query}
              maxLength={200}
              autoComplete="off"
              enterKeyHint="search"
              placeholder="e.g. Pune, Maharashtra"
              aria-controls={state.status === 'results' ? resultsId : undefined}
              onChange={(event) => {
                cancel()
                setQuery(event.target.value)
                setState({ status: 'idle' })
              }}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing)
                  return
                // This control can be inside a vehicle/geofence form. Enter
                // searches only; it must never submit the surrounding draft.
                event.preventDefault()
                event.stopPropagation()
                void search()
              }}
            />
            <Button
              variant="secondary"
              pending={state.status === 'loading'}
              onClick={() => {
                void search()
              }}
            >
              <Search size={16} aria-hidden="true" />
              Search
            </Button>
            {query && (
              <IconButton
                variant="ghost"
                label="Clear location search"
                onClick={() => {
                  cancel()
                  setQuery('')
                  setState({ status: 'idle' })
                  input.current?.focus()
                }}
              >
                <X aria-hidden="true" />
              </IconButton>
            )}
          </div>
        )}
      </Field>
      <p
        className="map-location-search__status"
        role="status"
        aria-live="polite"
      >
        {statusMessage(state)}
      </p>
      {state.status === 'results' && (
        <ul
          className="map-location-search__results"
          id={resultsId}
          aria-label="Location search results"
        >
          {state.places.map((place, index) => (
            <li
              key={`${place.coordinate.latitude}:${place.coordinate.longitude}:${index}`}
            >
              <button type="button" onClick={() => choose(place)}>
                <strong>{place.name}</strong>
                {place.address && <span>{place.address}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="map-location-search__attribution">
        Search by{' '}
        <a href="https://photon.komoot.io" target="_blank" rel="noreferrer">
          Photon
        </a>
        {' · '}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap contributors
        </a>
      </p>
    </div>
  )
}

export function MapLocationSearch({ onSelect }: Props) {
  const searchPlaces = useContext(PlaceSearchContext)
  return searchPlaces ? (
    <LocationSearchControl searchPlaces={searchPlaces} onSelect={onSelect} />
  ) : null
}
