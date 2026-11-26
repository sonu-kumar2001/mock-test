import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '../../../components/actions/Button'
import { Field, TextInput } from '../../../components/forms/Field'
import { Dialog } from '../../../components/overlays/Dialog'
import { InlineNotice } from '../../../components/feedback/Feedback'
import { useFormFeedback } from '../../../components/forms/useFormFeedback'
import { RequestError } from '../../../lib/http/errors'
import {
  vehicleRegistrationSchema,
  type VehicleRegistration,
} from '../schemas/registration'
import { useRegisterVehicle } from '../hooks/useRegisterVehicle'
import '../styles/vehicle-registration.scss'
const fields = [
  {
    name: 'vehicleNumber',
    label: 'Vehicle number',
    placeholder: 'e.g. KA-01-AB-1234',
    type: 'text',
    autoComplete: 'off',
  },
  {
    name: 'driverName',
    label: 'Driver name',
    placeholder: 'Driver full name',
    type: 'text',
    autoComplete: 'name',
  },
  {
    name: 'vehicleType',
    label: 'Vehicle type',
    placeholder: 'e.g. Delivery van',
    type: 'text',
    autoComplete: 'off',
  },
  {
    name: 'phone',
    label: 'Phone',
    placeholder: 'Driver contact number',
    type: 'tel',
    autoComplete: 'tel',
  },
] as const
export function VehicleRegistrationDrawer({
  onClose,
  onRegistered,
}: {
  onClose: () => void
  onRegistered: (id: string) => void
}) {
  const form = useForm<VehicleRegistration>({
    resolver: zodResolver(vehicleRegistrationSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      vehicleNumber: '',
      driverName: '',
      vehicleType: '',
      phone: '',
    },
  })
  const mutation = useRegisterVehicle(),
    mounted = useRef(true)
  const { notify, onInvalid } = useFormFeedback()
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  useEffect(() => {
    mounted.current = true
    form.setFocus('vehicleNumber')
    return () => {
      mounted.current = false
    }
  }, [form])
  const { errors, isDirty, isSubmitting } = form.formState
  const requestClose = () => {
    if (isSubmitting) return
    if (isDirty) {
      setConfirmDiscard(true)
      return
    }
    onClose()
  }
  const submit = async (draft: VehicleRegistration) => {
    form.clearErrors('root.serverError')
    try {
      const saved = await mutation.mutateAsync(draft)
      if (!mounted.current) return
      form.reset()
      notify({
        tone: 'success',
        message: `${saved.vehicle_number} registered.`,
      })
      onRegistered(saved.id)
    } catch (error) {
      if (!mounted.current) return
      if (error instanceof RequestError && error.kind === 'cancelled') return
      let message =
        'Unable to register this vehicle. Your entries are preserved.'
      if (error instanceof RequestError) message = error.message
      form.setError('root.serverError', { message })
      notify({ tone: 'danger', message })
    }
  }
  return (
    <Dialog
      open
      title="Register vehicle"
      placement="end"
      onClose={requestClose}
    >
      <form
        className="vehicle-registration"
        aria-label="Vehicle registration"
        noValidate
        onSubmit={(event) => {
          void form.handleSubmit(submit, onInvalid)(event)
        }}
      >
        <p>
          Add a vehicle and its driver to the fleet. Record its first location
          separately after registration.
        </p>
        <fieldset disabled={isSubmitting}>
          {fields.map((field) => (
            <Field
              key={field.name}
              label={field.label}
              required
              error={errors[field.name]?.message ?? ''}
            >
              {(props) => (
                <TextInput
                  {...props}
                  {...form.register(field.name)}
                  type={field.type}
                  autoComplete={field.autoComplete}
                  autoFocus={field.name === 'vehicleNumber'}
                  placeholder={field.placeholder}
                />
              )}
            </Field>
          ))}
        </fieldset>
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
              <p>Discard this registration draft?</p>
              <div className="vehicle-registration__actions">
                <Button
                  variant="secondary"
                  autoFocus
                  onClick={() => setConfirmDiscard(false)}
                >
                  Keep editing
                </Button>
                <Button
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
        <div className="vehicle-registration__actions">
          <Button
            variant="secondary"
            disabled={isSubmitting}
            onClick={requestClose}
          >
            Cancel
          </Button>
          <Button type="submit" pending={isSubmitting}>
            Register vehicle
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
