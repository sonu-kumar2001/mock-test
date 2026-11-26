import { ChevronRight, Pentagon } from 'lucide-react'
import { Button } from '../../../components/actions/Button'
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  InlineNotice,
} from '../../../components/feedback/Feedback'
import type { Geofence } from '../api/geofences'
import { categoryPresentation } from '../data/categories'
import { withoutClosingPoint } from '../schemas/geofence-draft'
import '../styles/geofence-list.scss'
export function GeofenceList({
  zones,
  loading,
  error,
  filtered,
  selectedId,
  onSelect,
  onRetry,
  onCreate,
}: {
  zones: readonly Geofence[]
  loading: boolean
  error: string | null
  filtered: boolean
  selectedId: string | null
  onSelect: (id: string) => void
  onRetry: () => void
  onCreate: () => void
}) {
  return (
    <section className="geofence-list" aria-label="Saved geofences">
      <div className="geofence-list__heading">
        <h2>Zone registry</h2>
        <span>{zones.length} shown</span>
      </div>
      {loading && <LoadingSkeleton label="Loading geofences" />}
      {error && (
        <ErrorState
          title="Geofences could not refresh"
          message={error}
          onRetry={onRetry}
        />
      )}
      {error && zones.length > 0 && (
        <InlineNotice tone="warning">
          Showing boundaries from the last successful read.
        </InlineNotice>
      )}
      {!loading && !error && zones.length === 0 && (
        <EmptyState
          title={
            filtered
              ? 'No zones in this category'
              : 'Create your first geofence'
          }
          action={
            <Button variant="secondary" onClick={onCreate}>
              Create a zone
            </Button>
          }
        >
          {filtered
            ? 'Choose another category or create a zone.'
            : 'Draw a boundary or enter coordinates to define a zone.'}
        </EmptyState>
      )}
      <ul className="geofence-list__items">
        {zones.map((zone) => (
          <li key={zone.id} data-selection-preserve>
            <button
              type="button"
              className="geofence-list__zone"
              aria-pressed={selectedId === zone.id}
              onClick={() => onSelect(zone.id)}
            >
              <span className="geofence-list__category">
                <Pentagon
                  size={15}
                  style={{ color: categoryPresentation[zone.category].color }}
                  aria-hidden="true"
                />
                {categoryPresentation[zone.category].label}
              </span>
              <span className="geofence-list__name">
                {zone.name}
                <ChevronRight size={16} aria-hidden="true" />
              </span>
              <span className="geofence-list__description">
                {zone.description || 'No description provided.'}
              </span>
              <span className="geofence-list__metadata">
                {withoutClosingPoint(zone.vertices).length} vertices · Created{' '}
                {new Date(zone.createdAt).toLocaleDateString()}
              </span>
            </button>
            {selectedId === zone.id && (
              <details className="geofence-list__coordinates">
                <summary>View boundary coordinates</summary>
                <ol>
                  {withoutClosingPoint(zone.vertices).map((point, index) => (
                    <li className="font-mono" key={index}>
                      {point.latitude}, {point.longitude}
                    </li>
                  ))}
                </ol>
                <p>The final point connects to the first.</p>
              </details>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
