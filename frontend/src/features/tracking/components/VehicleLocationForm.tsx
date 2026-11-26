import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '../../../components/actions/Button'
import { Field, Select, TextInput } from '../../../components/forms/Field'
import { Checkbox } from '../../../components/forms/ChoiceFields'
import {
  InlineNotice,
  LoadingSkeleton,
} from '../../../components/feedback/Feedback'
import { useFormFeedback } from '../../../components/forms/useFormFeedback'
import type { Vehicle } from '../../vehicles'
import type { Coordinate } from '../../../types/coordinate'
import { RequestError } from '../../../lib/http/errors'
import {
  localDateTimeToTimestamp,
  normalizeLocalDateTime,
  toLocalDateTime,
} from '../../../lib/date-time'
import { useRecordLocation } from '../hooks/useRecordLocation'
import {
  locationFormDraftSchema,
  type LocationFormDraft,
  type LocationDraft,
} from '../schemas/location'
import type { CurrentPosition } from '../api/tracking'
import type {
  CurrentLocationState,
  LocationBoundaries,
} from '../types/location-editor'
import { CurrentLocationSummary } from './CurrentLocationSummary'
import '../styles/location-form.scss'
const LocationMap = lazy(() => import('./LocationMap'))
export function VehicleLocationForm({
  vehicles,
  selectedVehicleId,
  initialCoordinate,
  mapConfig,
  onAccepted,
  currentPosition,
  positionState = 'loading',
  lastReadAt = 0,
  onRefresh,
  onVehicleChange,
  onDirtyChange,
  onSubmittingChange,
  zones = [],
  zonesLoading = false,
  zonesError = null,
}: Partial<LocationBoundaries> & {
  vehicles: readonly Vehicle[]
  selectedVehicleId: string | null
  initialCoordinate: Coordinate | null
  mapConfig: { tileUrl: string; attribution: string }
  onAccepted: (vehicleId: string) => void
  currentPosition?: CurrentPosition | undefined
  positionState?: CurrentLocationState
  lastReadAt?: number
  onRefresh?: () => void
  onVehicleChange?: (id: string) => void
  onDirtyChange?: (dirty: boolean) => void
  onSubmittingChange?: (submitting: boolean) => void
}) {
  const initialPoint =
    currentPosition === undefined
      ? initialCoordinate
      : (currentPosition.location?.coordinate ?? null)
  const mounted = useRef(true),
    seeded = useRef(currentPosition !== undefined || initialPoint !== null)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const [initialTimestamp] = useState(() => new Date().toISOString())
  const timestampSnapshot = useRef({
    local: toLocalDateTime(initialTimestamp),
    timestamp: initialTimestamp,
  })
  const form = useForm<LocationFormDraft>({
    resolver: zodResolver(locationFormDraftSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      vehicleId: selectedVehicleId ?? '',
      latitude: initialPoint?.latitude.toString() ?? '',
      longitude: initialPoint?.longitude.toString() ?? '',
      timestampLocal: toLocalDateTime(initialTimestamp),
    },
  })
  const mutation = useRecordLocation(),
    [picking, setPicking] = useState(true)
  const { notify, onInvalid } = useFormFeedback()
  const [view, setView] = useState({
    center: initialPoint ?? { latitude: 12.9716, longitude: 77.5946 },
    revision: 0,
  })
  const latitude = useWatch({ control: form.control, name: 'latitude' }),
    longitude = useWatch({ control: form.control, name: 'longitude' }),
    vehicleId = useWatch({ control: form.control, name: 'vehicleId' })
  const coordinate =
    latitude.trim() !== '' &&
    longitude.trim() !== '' &&
    Number.isFinite(Number(latitude)) &&
    Number.isFinite(Number(longitude)) &&
    Math.abs(Number(latitude)) <= 90 &&
    Math.abs(Number(longitude)) <= 180
      ? { latitude: Number(latitude), longitude: Number(longitude) }
      : null
  const { errors, isSubmitting, isDirty } = form.formState
  useEffect(() => {
    onDirtyChange?.(isDirty)
  }, [isDirty, onDirtyChange])
  useEffect(() => {
    onSubmittingChange?.(isSubmitting)
  }, [isSubmitting, onSubmittingChange])
  // Only the first authoritative read may seed an untouched editable draft.
  useEffect(() => {
    if (seeded.current || !currentPosition) return
    seeded.current = true
    if (isDirty) return
    form.reset({
      ...form.getValues(),
      latitude: currentPosition.location?.coordinate.latitude.toString() ?? '',
      longitude:
        currentPosition.location?.coordinate.longitude.toString() ?? '',
    })
  }, [currentPosition, form, isDirty])
  const submit = async (draft: LocationFormDraft) => {
    form.clearErrors('root.serverError')
    const local = normalizeLocalDateTime(draft.timestampLocal)
    const converted = localDateTimeToTimestamp(draft.timestampLocal)
    if (!local || !converted) {
      form.setError(
        'timestampLocal',
        { message: 'Choose a valid date and time in the displayed timezone.' },
        { shouldFocus: true },
      )
      onInvalid()
      return
    }
    // Native controls may omit zero seconds/fractions. Compare normalized
    // local values and retain the original instant for an unchanged retry.
    if (timestampSnapshot.current.local !== local)
      timestampSnapshot.current = { local, timestamp: converted }
    const command: LocationDraft = {
      vehicleId: draft.vehicleId,
      latitude: draft.latitude,
      longitude: draft.longitude,
      timestamp: timestampSnapshot.current.timestamp,
    }
    try {
      await mutation.mutateAsync(command)
      if (!mounted.current) return
      notify({
        tone: 'success',
        message: `Location recorded for ${vehicles.find((vehicle) => vehicle.id === draft.vehicleId)?.vehicleNumber ?? 'vehicle'}.`,
      })
      onAccepted(draft.vehicleId)
    } catch (error) {
      if (!mounted.current) return
      if (error instanceof RequestError && error.kind === 'cancelled') return
      let message =
        'Unable to record this location. Your entered values are preserved.'
      if (error instanceof RequestError) message = error.message
      if (error instanceof RequestError && error.status === 409)
        message = `${error.message} Inspect the refreshed position and use a newer timestamp for a new sample. Your original values are preserved for an exact retry.`
      form.setError('root.serverError', { message })
      notify({ tone: 'danger', message })
    }
  }
  return (
    <form
      className="location-form"
      noValidate
      onSubmit={(event) => {
        void form.handleSubmit(submit, onInvalid)(event)
      }}
    >
      <p>
        Choose a vehicle and draft point, then save explicitly. Map clicks never
        submit a location.
      </p>
      <Field label="Vehicle" required error={errors.vehicleId?.message ?? ''}>
        {(props) => (
          <Select
            {...props}
            {...form.register('vehicleId')}
            disabled={isSubmitting}
            value={vehicleId}
            onChange={(event) => {
              if (onVehicleChange) onVehicleChange(event.target.value)
              else
                form.setValue('vehicleId', event.target.value, {
                  shouldDirty: true,
                })
            }}
          >
            <option value="">Choose a vehicle</option>
            {vehicles.map((vehicle) => (
              <option key={vehicle.id} value={vehicle.id}>
                {vehicle.vehicleNumber} · {vehicle.driverName}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <div className="location-editor">
        <div className="location-editor__fields">
          <fieldset disabled={isSubmitting}>
            <div className="location-form__coordinates">
              <Field
                label="Latitude"
                required
                error={errors.latitude?.message ?? ''}
              >
                {(props) => (
                  <TextInput
                    {...props}
                    {...form.register('latitude')}
                    inputMode="decimal"
                    placeholder="12.9716"
                  />
                )}
              </Field>
              <Field
                label="Longitude"
                required
                error={errors.longitude?.message ?? ''}
              >
                {(props) => (
                  <TextInput
                    {...props}
                    {...form.register('longitude')}
                    inputMode="decimal"
                    placeholder="77.5946"
                  />
                )}
              </Field>
            </div>
            <Field
              label="Timestamp"
              required
              hint={`Timezone: ${Intl.DateTimeFormat().resolvedOptions().timeZone}. Converted to UTC when saved.`}
              error={errors.timestampLocal?.message ?? ''}
            >
              {(props) => (
                <TextInput
                  {...props}
                  {...form.register('timestampLocal')}
                  type="datetime-local"
                  step="0.001"
                />
              )}
            </Field>
            <Button
              variant="secondary"
              onClick={() => {
                const timestamp = new Date().toISOString()
                const local = toLocalDateTime(timestamp)
                timestampSnapshot.current = { local, timestamp }
                form.setValue('timestampLocal', local, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }}
            >
              Set to now
            </Button>
            <Checkbox
              label="Choose coordinates on the map"
              checked={picking}
              onChange={(event) => setPicking(event.target.checked)}
            />
          </fieldset>
          {errors.root?.serverError?.message && (
            <div role="alert">
              <InlineNotice tone="danger">
                {errors.root.serverError.message}
              </InlineNotice>
            </div>
          )}
          <Button
            type="submit"
            pending={isSubmitting}
            disabled={vehicles.length === 0}
          >
            Save location
          </Button>
          <CurrentLocationSummary
            position={currentPosition}
            state={vehicleId ? positionState : 'none'}
            lastReadAt={lastReadAt}
            {...(onRefresh ? { onRefresh } : {})}
          />
        </div>
        <Suspense
          fallback={<LoadingSkeleton label="Loading location picker" />}
        >
          <LocationMap
            center={view.center}
            viewRevision={view.revision}
            mapConfig={mapConfig}
            coordinate={coordinate}
            currentCoordinate={currentPosition?.location?.coordinate ?? null}
            currentMembershipIds={(currentPosition?.memberships ?? []).map(
              (zone) => zone.geofenceId,
            )}
            zones={zones}
            zonesLoading={zonesLoading}
            zonesError={zonesError}
            enabled={Boolean(vehicleId) && picking && !isSubmitting}
            onCenter={(point) =>
              setView((previous) => ({
                center: point,
                revision: previous.revision + 1,
              }))
            }
            onChange={(point) => {
              form.setValue('latitude', String(point.latitude), {
                shouldDirty: true,
                shouldValidate: true,
              })
              form.setValue('longitude', String(point.longitude), {
                shouldDirty: true,
                shouldValidate: true,
              })
            }}
          />
        </Suspense>
      </div>
    </form>
  )
}
