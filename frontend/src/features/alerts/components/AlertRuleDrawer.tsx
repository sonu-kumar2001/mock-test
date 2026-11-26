import { useEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router-dom'
import { Button } from '../../../components/actions/Button'
import { Field, Select } from '../../../components/forms/Field'
import { RadioGroup } from '../../../components/forms/ChoiceFields'
import { Dialog } from '../../../components/overlays/Dialog'
import { InlineNotice } from '../../../components/feedback/Feedback'
import { useFormFeedback } from '../../../components/forms/useFormFeedback'
import { RequestError } from '../../../lib/http/errors'
import {
  alertRuleDraftSchema,
  type AlertRuleDraft,
} from '../schemas/alert-rule'
import { useConfigureAlertRule } from '../hooks/useConfigureAlertRule'
import { ruleEventOptions, ruleSummary } from '../data/rule-presentation'
import type { AlertRuleReferences } from '../types/rule-references'
import '../styles/alert-rule-form.scss'
export function AlertRuleDrawer({
  references,
  onClose,
  onConfigured,
}: {
  references: AlertRuleReferences
  onClose: () => void
  onConfigured: (id: string) => void
}) {
  const form = useForm<AlertRuleDraft>({
    resolver: zodResolver(alertRuleDraftSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: { geofenceId: '', vehicleId: '', eventType: 'both' },
  })
  const mutation = useConfigureAlertRule(),
    mounted = useRef(true)
  const { notify, onInvalid } = useFormFeedback()
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const geofenceId = useWatch({ control: form.control, name: 'geofenceId' }),
    vehicleId = useWatch({ control: form.control, name: 'vehicleId' }),
    eventType = useWatch({ control: form.control, name: 'eventType' })
  const geofence = references.geofences.find((zone) => zone.id === geofenceId),
    vehicle = references.vehicles.find((item) => item.id === vehicleId)
  const { errors, isDirty, isSubmitting } = form.formState
  useEffect(() => {
    mounted.current = true
    form.setFocus('geofenceId')
    return () => {
      mounted.current = false
    }
  }, [form])
  const requestClose = () => {
    if (isSubmitting) return
    if (isDirty) setConfirmDiscard(true)
    else onClose()
  }
  const submit = async (draft: AlertRuleDraft) => {
    form.clearErrors('root.serverError')
    try {
      const saved = await mutation.mutateAsync(draft)
      if (!mounted.current) return
      form.reset()
      notify({ tone: 'success', message: 'Alert rule configured.' })
      onConfigured(saved.alert_id)
    } catch (error) {
      if (!mounted.current) return
      if (error instanceof RequestError && error.kind === 'cancelled') return
      let message =
        'Unable to configure this rule. Your selections are preserved.'
      if (error instanceof RequestError)
        message = `${error.message} Your selections are preserved.`
      if (error instanceof RequestError && error.status === 409)
        message =
          'This rule already exists. Change its geofence, vehicle scope, or direction to create another rule. Your selections are preserved.'
      form.setError('root.serverError', { message })
      notify({ tone: 'danger', message })
    }
  }
  return (
    <Dialog
      open
      title="Create alert rule"
      placement="end"
      onClose={requestClose}
    >
      <form
        className="alert-rule-form"
        aria-label="Alert rule configuration"
        noValidate
        onSubmit={(event) => {
          void form.handleSubmit(submit, onInvalid)(event)
        }}
      >
        <p>
          Choose the boundary, vehicle scope, and crossing direction to monitor.
          Rules apply to future crossings.
        </p>
        {(references.geofencesError || references.vehiclesError) && (
          <InlineNotice tone="warning">
            Some choices could not refresh. Last-loaded choices remain
            available; your draft is preserved.
          </InlineNotice>
        )}
        <fieldset className="alert-rule-form__fields" disabled={isSubmitting}>
          <Field
            label="Geofence"
            required
            error={errors.geofenceId?.message ?? ''}
          >
            {(props) => (
              <Select {...props} {...form.register('geofenceId')}>
                <option value="">
                  {references.geofencesLoading
                    ? 'Loading geofences…'
                    : 'Choose a geofence'}
                </option>
                {references.geofences.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {!references.geofencesLoading &&
            !references.geofencesError &&
            !references.geofences.length && (
              <p>
                Create a geofence before configuring a rule.{' '}
                <Link to="/geofences">Open geofences</Link>
              </p>
            )}
          <Field
            label="Vehicle scope"
            hint="All vehicles includes every registered vehicle, including vehicles registered later."
            error={errors.vehicleId?.message ?? ''}
          >
            {(props) => (
              <Select {...props} {...form.register('vehicleId')}>
                <option value="">All vehicles</option>
                {references.vehicles.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.vehicleNumber} · {item.driverName}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {references.vehiclesLoading && (
            <p role="status">Loading vehicle choices…</p>
          )}
          {!references.vehiclesLoading &&
            !references.vehiclesError &&
            !references.vehicles.length && (
              <p>
                No vehicles registered yet. All-vehicle rules are available.{' '}
                <Link to="/vehicles">Open vehicles</Link>
              </p>
            )}
          <RadioGroup
            label="Event type"
            name="eventType"
            options={ruleEventOptions}
            value={eventType}
            onChange={(value) => {
              const parsed = alertRuleDraftSchema.shape.eventType.parse(value)
              form.setValue('eventType', parsed, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }}
          />
        </fieldset>
        <div className="alert-rule-form__preview" aria-label="Rule preview">
          <strong>Rule preview</strong>
          <p>
            {geofence
              ? ruleSummary(
                  geofence.name,
                  vehicleId ? (vehicle?.vehicleNumber ?? vehicleId) : null,
                  eventType,
                )
              : 'Choose a geofence to preview this rule.'}
          </p>
        </div>
        <p className="alert-rule-form__hint">
          Multiple matching rules create one notification per crossing.
          Restricted zones also need a matching rule.
        </p>
        {errors.root?.serverError?.message && (
          <div role="alert">
            <InlineNotice tone="danger">
              {errors.root.serverError.message}
            </InlineNotice>
          </div>
        )}
        {confirmDiscard && (
          <div role="alert">
            <InlineNotice tone="warning">
              <p>Discard this alert rule draft?</p>
              <div className="alert-rule-form__actions">
                <Button
                  variant="secondary"
                  disabled={isSubmitting}
                  autoFocus
                  onClick={() => setConfirmDiscard(false)}
                >
                  Keep editing
                </Button>
                <Button
                  disabled={isSubmitting}
                  onClick={() => {
                    form.reset()
                    onClose()
                  }}
                >
                  Discard draft
                </Button>
              </div>
            </InlineNotice>
          </div>
        )}
        <div className="alert-rule-form__actions">
          <Button
            variant="secondary"
            disabled={isSubmitting}
            onClick={requestClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            pending={isSubmitting}
            disabled={!references.geofences.length}
          >
            Save alert rule
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
