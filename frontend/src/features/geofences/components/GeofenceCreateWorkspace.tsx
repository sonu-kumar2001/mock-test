import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2, Undo2 } from 'lucide-react'
import { Button, IconButton } from '../../../components/actions/Button'
import {
  Field,
  Select,
  TextInput,
  TextArea,
} from '../../../components/forms/Field'
import { InlineNotice } from '../../../components/feedback/Feedback'
import { Dialog } from '../../../components/overlays/Dialog'
import { useFormFeedback } from '../../../components/forms/useFormFeedback'
import { RequestError } from '../../../lib/http/errors'
import { categoryPresentation } from '../data/categories'
import { useCreateGeofence } from '../hooks/useCreateGeofence'
import {
  geofenceDraftSchema,
  readDraftVertices,
  withoutClosingPoint,
  type GeofenceDraft,
} from '../schemas/geofence-draft'
import { GeofenceMapPanel } from './GeofenceMapPanel'
import type { GeofenceCategory } from '../schemas/geofence'
import '../styles/geofence-form.scss'
type MapProps = Omit<ComponentProps<typeof GeofenceMapPanel>, 'draft'>
export function GeofenceCreateWorkspace({
  map,
  onCancel,
  onCreated,
}: {
  map: MapProps
  onCancel: () => void
  onCreated: (id: string, category: GeofenceCategory) => void
}) {
  const form = useForm<GeofenceDraft>({
    resolver: zodResolver(geofenceDraftSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      name: '',
      description: '',
      category: 'delivery_zone',
      vertices: [],
    },
  })
  const points = useFieldArray({ control: form.control, name: 'vertices' })
  const rows = useWatch({ control: form.control, name: 'vertices' })
  const vertices = readDraftVertices(rows)
  const [inputMode, setInputMode] = useState<'map' | 'coordinates'>('map'),
    [mode, setMode] = useState<'drawing' | 'preview'>('drawing'),
    [confirmDiscard, setConfirmDiscard] = useState(false)
  const mutation = useCreateGeofence(),
    mounted = useRef(true)
  const { notify, onInvalid } = useFormFeedback()
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const { errors, isSubmitting, isDirty } = form.formState
  const submit = async (draft: GeofenceDraft) => {
    form.clearErrors('root.serverError')
    try {
      const saved = await mutation.mutateAsync(draft)
      if (!mounted.current) return
      form.reset()
      notify({ tone: 'success', message: `${saved.name} geofence created.` })
      onCreated(saved.id, draft.category)
    } catch (error) {
      if (!mounted.current) return
      if (error instanceof RequestError && error.kind === 'cancelled') return
      let message = 'Unable to create this zone. Your draft is preserved.'
      if (error instanceof RequestError) message = error.message
      form.setError('root.serverError', { message })
      notify({ tone: 'danger', message })
    }
  }
  const cancel = () => {
    if (isSubmitting) return
    if (isDirty) {
      setConfirmDiscard(true)
      return
    }
    onCancel()
  }
  const preview = async () => {
    if (await form.trigger('vertices', { shouldFocus: true }))
      setMode('preview')
    else onInvalid()
  }
  const resetBoundary = () => {
    points.replace([])
    setMode('drawing')
    form.clearErrors('vertices')
  }
  const polygonError =
    errors.vertices?.root?.message ?? errors.vertices?.message
  return (
    <div className="geofence-workspace geofence-workspace--creating">
      <form
        className="geofence-form"
        aria-label="Create geographic zone"
        noValidate
        onSubmit={(event) => {
          void form.handleSubmit(submit, onInvalid)(event)
        }}
      >
        <div className="geofence-form__heading">
          <div>
            <h2>Create geographic zone</h2>
            <p>Define a boundary for your fleet.</p>
          </div>
          <Button variant="ghost" onClick={cancel} disabled={isSubmitting}>
            Cancel
          </Button>
        </div>
        <fieldset disabled={isSubmitting} className="geofence-form__fields">
          <Field label="Zone name" required error={errors.name?.message ?? ''}>
            {(props) => (
              <TextInput
                {...props}
                {...form.register('name')}
                autoFocus
                placeholder="e.g. North Depot"
              />
            )}
          </Field>
          <Field label="Description" error={errors.description?.message ?? ''}>
            {(props) => (
              <TextArea
                {...props}
                {...form.register('description')}
                placeholder="What is this zone used for?"
                rows={2}
              />
            )}
          </Field>
          <Field
            label="Zone category"
            required
            error={errors.category?.message ?? ''}
          >
            {(props) => (
              <Select {...props} {...form.register('category')}>
                {Object.entries(categoryPresentation).map(([value, item]) => (
                  <option key={value} value={value}>
                    {item.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div
            className="geofence-form__mode"
            role="group"
            aria-label="Boundary input method"
          >
            <Button
              variant={inputMode === 'map' ? 'primary' : 'secondary'}
              aria-pressed={inputMode === 'map'}
              onClick={() => setInputMode('map')}
            >
              Draw on map
            </Button>
            <Button
              variant={inputMode === 'coordinates' ? 'primary' : 'secondary'}
              aria-pressed={inputMode === 'coordinates'}
              onClick={() => setInputMode('coordinates')}
            >
              Enter coordinates
            </Button>
          </div>
          <div className="geofence-form__boundary-heading">
            <h3>Boundary points</h3>
            <span>{points.fields.length} points</span>
          </div>
          <p className="geofence-form__hint">
            Enter points in boundary order, latitude first. The last point
            connects to the first when saved.
          </p>
          {points.fields.length === 0 && (
            <p className="geofence-form__empty">
              Click the map or add a coordinate point to begin.
            </p>
          )}
          <ol className="geofence-form__points">
            {points.fields.map((point, index) => (
              <li key={point.id}>
                <span
                  className="geofence-form__point-number"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <Field
                  label={`Latitude ${index + 1}`}
                  required
                  error={errors.vertices?.[index]?.latitude?.message ?? ''}
                >
                  {(props) => (
                    <TextInput
                      {...props}
                      {...form.register(`vertices.${index}.latitude`, {
                        onChange: () => setMode('drawing'),
                      })}
                      inputMode="decimal"
                      placeholder="12.9716"
                    />
                  )}
                </Field>
                <Field
                  label={`Longitude ${index + 1}`}
                  required
                  error={errors.vertices?.[index]?.longitude?.message ?? ''}
                >
                  {(props) => (
                    <TextInput
                      {...props}
                      {...form.register(`vertices.${index}.longitude`, {
                        onChange: () => setMode('drawing'),
                      })}
                      inputMode="decimal"
                      placeholder="77.5946"
                    />
                  )}
                </Field>
                <IconButton
                  label={`Remove point ${index + 1}`}
                  variant="ghost"
                  onClick={() => {
                    points.remove(index)
                    setMode('drawing')
                  }}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </IconButton>
              </li>
            ))}
          </ol>
          <Button
            variant="secondary"
            onClick={() => {
              points.append({ latitude: '', longitude: '' })
              setInputMode('coordinates')
              setMode('drawing')
            }}
          >
            <Plus size={16} aria-hidden="true" />
            Add coordinate point
          </Button>
          {polygonError && (
            <p className="field__error" role="alert">
              {polygonError}
            </p>
          )}
          {vertices === null && (
            <InlineNotice tone="warning">
              Complete or remove invalid coordinate rows before drawing or
              previewing.
            </InlineNotice>
          )}
          <div className="geofence-form__boundary-actions">
            <Button
              variant="secondary"
              onClick={() => {
                void preview()
              }}
              disabled={mode === 'preview'}
            >
              Preview polygon
            </Button>
            <Button
              variant="ghost"
              onClick={resetBoundary}
              disabled={points.fields.length === 0}
            >
              <Undo2 size={16} aria-hidden="true" />
              Reset polygon
            </Button>
          </div>
          {mode === 'preview' && (
            <InlineNotice>
              Boundary preview ready. The server checks polygon geometry when
              you save.{' '}
              <Button
                variant="ghost"
                onClick={() => {
                  setInputMode('map')
                  setMode('drawing')
                }}
              >
                Resume drawing
              </Button>
            </InlineNotice>
          )}
        </fieldset>
        {errors.root?.serverError?.message && (
          <div role="alert">
            <InlineNotice tone="danger">
              {errors.root.serverError.message}
            </InlineNotice>
          </div>
        )}
        <div className="geofence-form__footer">
          <span>
            Saving creates a zone. Alert rules are configured separately.
          </span>
          <Button type="submit" pending={isSubmitting}>
            Save geofence
          </Button>
        </div>
      </form>
      <GeofenceMapPanel
        {...map}
        draft={{
          vertices: vertices ?? [],
          mode,
          enabled:
            !isSubmitting &&
            inputMode === 'map' &&
            mode === 'drawing' &&
            vertices !== null,
          onVerticesChange: (next) => {
            points.replace(
              withoutClosingPoint(next).map((point) => ({
                latitude: String(point.latitude),
                longitude: String(point.longitude),
              })),
            )
            form.clearErrors('vertices')
          },
          onModeChange: setMode,
        }}
      />
      <Dialog
        open={confirmDiscard}
        title="Discard this geofence draft?"
        onClose={() => setConfirmDiscard(false)}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setConfirmDiscard(false)}
            >
              Keep editing
            </Button>
            <Button
              onClick={() => {
                form.reset()
                onCancel()
              }}
            >
              Discard draft
            </Button>
          </>
        }
      >
        <p>
          Your unsaved name, description, and boundary points will be cleared.
        </p>
      </Dialog>
    </div>
  )
}
