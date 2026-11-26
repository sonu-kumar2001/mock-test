import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '../../../components/actions/Button'
import { Field, Select, TextInput } from '../../../components/forms/Field'
import { InlineNotice } from '../../../components/feedback/Feedback'
import { useFormFeedback } from '../../../components/forms/useFormFeedback'
import {
  historyFilterDraftSchema,
  type HistoryFilterDraft,
} from '../schemas/history-filters'
import { timestampMicroseconds } from '../data/history-parameters'
import { appliedDateBound } from '../data/history-dates'
import { toLocalDateTime } from '../../../lib/date-time'
import type {
  HistoryFilters as AppliedFilters,
  HistoryReferences,
} from '../types/history'
import '../styles/history-filters.scss'
export function HistoryFilters({
  applied,
  references,
  onApply,
  onClear,
}: {
  applied: AppliedFilters
  references: HistoryReferences
  onApply: (filters: AppliedFilters) => void
  onClear: () => void
}) {
  const { notify, onInvalid } = useFormFeedback()
  const form = useForm<HistoryFilterDraft>({
    resolver: zodResolver(historyFilterDraftSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      vehicleId: applied.vehicleId ?? '',
      geofenceId: applied.geofenceId ?? '',
      startLocal: toLocalDateTime(applied.startDate),
      endLocal: toLocalDateTime(applied.endDate),
    },
  })
  const [vehicleId, geofenceId] = useWatch({
    control: form.control,
    name: ['vehicleId', 'geofenceId'],
  })
  const { errors, isDirty } = form.formState
  const submit = (draft: HistoryFilterDraft) => {
    const startDate = appliedDateBound(draft.startLocal, applied.startDate),
      endDate = appliedDateBound(draft.endLocal, applied.endDate)
    if (
      startDate &&
      endDate &&
      timestampMicroseconds(startDate) > timestampMicroseconds(endDate)
    ) {
      form.setError(
        'endLocal',
        { message: 'End date must not be before start date.' },
        { shouldFocus: true },
      )
      notify({
        tone: 'danger',
        message: 'End date must not be before start date.',
      })
      return
    }
    onApply({
      vehicleId: draft.vehicleId || null,
      geofenceId: draft.geofenceId || null,
      startDate,
      endDate,
    })
    form.reset(draft)
  }
  return (
    <form
      className="history-filters"
      aria-label="History filters"
      noValidate
      onSubmit={(event) => {
        void form.handleSubmit(submit, onInvalid)(event)
      }}
    >
      <div className="history-filters__fields">
        <Field label="Vehicle" error={errors.vehicleId?.message ?? ''}>
          {(props) => (
            <Select
              {...props}
              {...form.register('vehicleId')}
              value={vehicleId}
            >
              <option value="">All vehicles</option>
              {applied.vehicleId &&
                !references.vehicles.some(
                  (vehicle) => vehicle.id === applied.vehicleId,
                ) && (
                  <option value={applied.vehicleId}>
                    Selected vehicle: {applied.vehicleId}
                  </option>
                )}
              {references.vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.vehicleNumber}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Geofence" error={errors.geofenceId?.message ?? ''}>
          {(props) => (
            <Select
              {...props}
              {...form.register('geofenceId')}
              value={geofenceId}
            >
              <option value="">All geofences</option>
              {applied.geofenceId &&
                !references.geofences.some(
                  (zone) => zone.id === applied.geofenceId,
                ) && (
                  <option value={applied.geofenceId}>
                    Selected geofence: {applied.geofenceId}
                  </option>
                )}
              {references.geofences.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field
          label="Start date and time"
          hint="Inclusive. Leave blank for no lower bound."
          error={errors.startLocal?.message ?? ''}
        >
          {(props) => (
            <TextInput
              {...props}
              {...form.register('startLocal')}
              type="datetime-local"
              step="0.001"
            />
          )}
        </Field>
        <Field
          label="End date and time"
          hint="Inclusive. Leave blank for no upper bound."
          error={errors.endLocal?.message ?? ''}
        >
          {(props) => (
            <TextInput
              {...props}
              {...form.register('endLocal')}
              type="datetime-local"
              step="0.001"
            />
          )}
        </Field>
      </div>
      <div className="history-filters__actions">
        <Button type="submit">Apply filters</Button>
        <Button
          variant="secondary"
          onClick={() => {
            form.reset({
              vehicleId: '',
              geofenceId: '',
              startLocal: '',
              endLocal: '',
            })
            onClear()
          }}
        >
          Clear filters
        </Button>
        <span>
          Timezone: {Intl.DateTimeFormat().resolvedOptions().timeZone}
        </span>
        {isDirty && (
          <span role="status">Filter changes are not applied yet.</span>
        )}
      </div>
      {(references.vehiclesLoading || references.geofencesLoading) && (
        <p role="status">Loading filter choices…</p>
      )}
      {(references.vehiclesError || references.geofencesError) && (
        <InlineNotice tone="warning">
          Some filter choices could not refresh. Historical results remain
          available.{' '}
          <Button variant="ghost" onClick={references.onRefresh}>
            Retry choices
          </Button>
        </InlineNotice>
      )}
    </form>
  )
}
