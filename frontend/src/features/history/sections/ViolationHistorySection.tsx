import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { Button } from '../../../components/actions/Button'
import {
  EmptyState,
  ErrorState,
  InlineNotice,
  LoadingSkeleton,
} from '../../../components/feedback/Feedback'
import { Pagination } from '../../../components/presentation/Pagination'
import { useErrorToast } from '../../../components/feedback/useErrorToast'
import { useOutsideSelection } from '../../../components/selection/useOutsideSelection'
import { useActiveView } from '../../../lib/query/useActiveView'
import { useHistory } from '../hooks/useHistory'
import {
  defaultHistoryParameters,
  historySearchParameters,
  lastHistoryOffset,
  parseHistoryParameters,
} from '../data/history-parameters'
import { HistoryFilters } from '../components/HistoryFilters'
import { HistoryTable } from '../components/HistoryTable'
import { HistoryInspector } from '../components/HistoryInspector'
import type { HistoryParameters, HistorySectionProps } from '../types/history'
import '../styles/history-workspace.scss'
export function ViolationHistorySection({
  references,
  mapConfig,
}: HistorySectionProps) {
  const [search, setSearch] = useSearchParams(),
    parsed = parseHistoryParameters(search),
    parameters = parsed.parameters
  useErrorToast(parameters ? null : parsed.error)
  const query = useHistory(parameters),
    active = useActiveView()
  const [selection, setSelection] = useState({
    id: null as string | null,
    revision: 0,
  })
  const clearSelection = () =>
    setSelection((previous) =>
      previous.id === null ? previous : { ...previous, id: null },
    )
  useOutsideSelection(selection.id !== null, clearSelection)
  const events = query.data?.events ?? [],
    selected = events.find((event) => event.id === selection.id) ?? null
  const totalCount = query.data?.totalCount ?? 0
  const invalidOffset =
    parameters !== null &&
    query.isSuccess &&
    !query.isPlaceholderData &&
    parameters.offset > 0 &&
    parameters.offset >= totalCount
  const correctedOffset = parameters
    ? lastHistoryOffset(totalCount, parameters.limit)
    : 0
  useEffect(() => {
    if (!parameters || !invalidOffset) return
    setSearch(
      historySearchParameters({ ...parameters, offset: correctedOffset }),
      { replace: true },
    )
  }, [parameters, invalidOffset, correctedOffset, setSearch])
  // Keep selection only while that event remains in the displayed result.
  if (query.data && !query.isPlaceholderData && selection.id && !selected) {
    setSelection({ id: null, revision: selection.revision })
  }
  const navigate = (next: HistoryParameters) =>
    setSearch(historySearchParameters(next))
  const clear = () => {
    setSearch(historySearchParameters(defaultHistoryParameters))
    clearSelection()
  }
  if (!parameters)
    return (
      <div className="history-workspace">
        <ErrorState title="Invalid history filters" message={parsed.error} />
        <Button variant="secondary" onClick={clear}>
          Reset history filters
        </Button>
      </div>
    )
  const loadingPage = query.isFetching || query.isPending || invalidOffset
  const pendingCount = query.isPlaceholderData || invalidOffset
  let summary = `${totalCount} historical ${totalCount === 1 ? 'event' : 'events'}`
  if (!query.data)
    summary = query.isError ? 'History unavailable' : 'Loading history'
  if (pendingCount) summary = 'Updating historical results…'
  const filterKey = JSON.stringify([
    parameters.vehicleId,
    parameters.geofenceId,
    parameters.startDate,
    parameters.endDate,
  ])
  return (
    <div className="history-workspace">
      <div className="history-workspace__toolbar">
        <strong role="status">{summary}</strong>
        <Button
          variant="secondary"
          pending={query.isFetching}
          disabled={!active}
          onClick={() => {
            void query.refetch()
          }}
        >
          <RefreshCw size={16} aria-hidden="true" />
          Refresh history
        </Button>
      </div>
      <p className="history-workspace__hint">
        Every saved geofence crossing appears here, including events without a
        matching alert rule. Newest events appear first. Times:{' '}
        {Intl.DateTimeFormat().resolvedOptions().timeZone}.
      </p>
      <HistoryFilters
        key={filterKey}
        applied={parameters}
        references={references}
        onApply={(filters) =>
          navigate({ ...parameters, ...filters, offset: 0 })
        }
        onClear={clear}
      />
      {!active && (
        <InlineNotice tone="warning">
          History refresh is paused while hidden or offline.
          {query.data
            ? ' Showing the last successful results.'
            : ' Connect to load historical events.'}
        </InlineNotice>
      )}
      {query.isError && (
        <ErrorState
          title="History could not refresh"
          message={query.error.message}
          onRetry={() => {
            void query.refetch()
          }}
        />
      )}
      {query.isError && query.data && (
        <InlineNotice tone="warning">
          Showing the last successful results for these filters.
        </InlineNotice>
      )}
      {query.isPending && (
        <LoadingSkeleton label="Loading historical events" rows={5} />
      )}
      {query.isPlaceholderData && (
        <InlineNotice>
          Showing previous results while the requested page loads. Its count is
          pending.
        </InlineNotice>
      )}
      {query.isFetching && query.data && !query.isPlaceholderData && (
        <p role="status">Refreshing historical results…</p>
      )}
      <div className="history-workspace__content">
        <div className="history-workspace__results" aria-busy={loadingPage}>
          {!query.isPending &&
            !query.isError &&
            !pendingCount &&
            events.length === 0 && (
              <EmptyState
                title={
                  parameters.vehicleId ||
                  parameters.geofenceId ||
                  parameters.startDate ||
                  parameters.endDate
                    ? 'No matching events'
                    : 'No geofence events recorded'
                }
              >
                Change the filters or record a vehicle crossing to see
                historical events.
              </EmptyState>
            )}
          {events.length > 0 && (
            <HistoryTable
              events={events}
              selectedId={selection.id}
              onSelect={(id) =>
                setSelection((previous) => ({
                  id,
                  revision: previous.revision + 1,
                }))
              }
            />
          )}
          {query.data && (
            <Pagination
              limit={parameters.limit}
              offset={parameters.offset}
              totalCount={totalCount}
              loading={loadingPage || !active}
              countPending={pendingCount}
              onPageChange={(page) => navigate({ ...parameters, ...page })}
            />
          )}
          <p className="history-workspace__hint">
            Page positions can shift as new events arrive. Refresh to read the
            latest saved results.
          </p>
        </div>
        <div data-selection-preserve>
          <HistoryInspector
            event={invalidOffset ? null : selected}
            mapConfig={mapConfig}
            viewRevision={selection.revision}
          />
        </div>
      </div>
    </div>
  )
}
