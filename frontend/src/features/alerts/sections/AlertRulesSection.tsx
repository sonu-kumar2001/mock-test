import { useState } from 'react'
import { Plus, RefreshCw } from 'lucide-react'
import { Button } from '../../../components/actions/Button'
import { Field, Select } from '../../../components/forms/Field'
import {
  EmptyState,
  ErrorState,
  InlineNotice,
  LoadingSkeleton,
} from '../../../components/feedback/Feedback'
import { useAlertRules } from '../hooks/useAlertRules'
import { AlertRuleDrawer } from '../components/AlertRuleDrawer'
import { AlertRuleList } from '../components/AlertRuleList'
import type { AlertRuleReferences } from '../types/rule-references'
import '../styles/alert-rules.scss'
export function AlertRulesSection({
  references,
}: {
  references: AlertRuleReferences
}) {
  const [geofenceId, setGeofenceId] = useState(''),
    [vehicleId, setVehicleId] = useState(''),
    [creating, setCreating] = useState(false),
    [selectedId, setSelectedId] = useState<string | null>(null)
  const query = useAlertRules({ geofenceId, vehicleId }),
    rules = query.data ?? []
  const filtered = Boolean(geofenceId || vehicleId)
  const clearFilters = () => {
    setGeofenceId('')
    setVehicleId('')
  }
  let summary = `${rules.length} configured ${rules.length === 1 ? 'rule' : 'rules'}${filtered ? ' matching filters' : ''}`
  if (query.isPending) summary = 'Loading alert rules'
  if (query.isError && !query.data) summary = 'Alert rules unavailable'
  return (
    <div className="alert-rules">
      <div className="alert-rules__toolbar">
        <strong role="status">{summary}</strong>
        <Button onClick={() => setCreating(true)}>
          <Plus size={17} aria-hidden="true" />
          Create alert rule
        </Button>
      </div>
      <div className="alert-rules__filters">
        <Field label="Filter by geofence">
          {(props) => (
            <Select
              {...props}
              value={geofenceId}
              onChange={(event) => setGeofenceId(event.target.value)}
            >
              <option value="">All geofences</option>
              {references.geofences.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Filter by vehicle">
          {(props) => (
            <Select
              {...props}
              value={vehicleId}
              onChange={(event) => setVehicleId(event.target.value)}
            >
              <option value="">All scopes</option>
              {references.vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.vehicleNumber}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Button variant="secondary" disabled={!filtered} onClick={clearFilters}>
          Clear filters
        </Button>
        <Button
          variant="secondary"
          pending={query.isFetching}
          onClick={() => {
            void query.refetch()
          }}
        >
          <RefreshCw size={16} aria-hidden="true" />
          Refresh rules
        </Button>
      </div>
      <p className="alert-rules__hint">
        Vehicle filters show vehicle-specific rules only. Choose All scopes to
        include global rules. Times:{' '}
        {Intl.DateTimeFormat().resolvedOptions().timeZone}.
      </p>
      {(references.geofencesLoading || references.vehiclesLoading) && (
        <p role="status">Loading filter choices…</p>
      )}
      {(references.geofencesError || references.vehiclesError) && (
        <InlineNotice tone="warning">
          Some filter choices could not refresh. Saved rules remain available.{' '}
          <Button variant="ghost" onClick={references.onRefreshReferences}>
            Retry choices
          </Button>
        </InlineNotice>
      )}
      {query.isError && (
        <ErrorState
          title="Alert rules could not refresh"
          message={query.error.message}
          onRetry={() => {
            void query.refetch()
          }}
        />
      )}
      {query.isError && query.data && (
        <InlineNotice tone="warning">
          Showing the last successful rules for these filters.
        </InlineNotice>
      )}
      {query.isPending && (
        <LoadingSkeleton label="Loading alert rules" rows={4} />
      )}
      {!query.isPending && !query.isError && rules.length === 0 && (
        <EmptyState
          title={
            filtered ? 'No matching rules' : 'Create your first alert rule'
          }
          action={
            <Button
              variant="secondary"
              onClick={() => {
                if (filtered) clearFilters()
                else setCreating(true)
              }}
            >
              {filtered ? 'Clear filters' : 'Create alert rule'}
            </Button>
          }
        >
          {filtered
            ? 'Change the geofence or vehicle filter to see more rules.'
            : 'Choose a geofence and crossing direction to receive matching live alerts.'}
        </EmptyState>
      )}
      {rules.length > 0 && (
        <AlertRuleList rules={rules} selectedId={selectedId} />
      )}
      {query.isFetching && !query.isPending && (
        <p role="status">Refreshing saved rules…</p>
      )}
      {selectedId &&
        !filtered &&
        !query.isFetching &&
        !query.isError &&
        !rules.some((rule) => rule.id === selectedId) && (
          <InlineNotice>
            Rule accepted. Refresh the list to retrieve its saved details.
          </InlineNotice>
        )}
      {creating && (
        <AlertRuleDrawer
          references={references}
          onClose={() => setCreating(false)}
          onConfigured={(id) => {
            setSelectedId(id)
            clearFilters()
            setCreating(false)
          }}
        />
      )}
    </div>
  )
}
