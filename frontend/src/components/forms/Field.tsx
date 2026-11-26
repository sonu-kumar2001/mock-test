import { useId, type ComponentProps, type ReactNode } from 'react'
import './forms.scss'

type FieldControlProps = {
  required?: boolean
  id: string
  'aria-describedby'?: string
  'aria-invalid'?: true
}
export function Field({
  label,
  hint,
  error,
  required,
  children,
}: {
  label: string
  hint?: string
  error?: string
  required?: boolean
  children: (props: FieldControlProps) => ReactNode
}) {
  const id = useId()
  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-error` : '']
    .filter(Boolean)
    .join(' ')
  const controlProps: FieldControlProps = {
    id,
    ...(required ? { required: true } : {}),
    ...(describedBy ? { 'aria-describedby': describedBy } : {}),
    ...(error ? { 'aria-invalid': true } : {}),
  }
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
        {required && (
          <span className="field__required" aria-hidden="true">
            {' '}
            (required)
          </span>
        )}
      </label>
      {children(controlProps)}
      {hint && (
        <p className="field__hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field__error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}
export function TextInput({
  className = '',
  type = 'text',
  onClick,
  ...props
}: ComponentProps<'input'>) {
  const hasPicker =
    type === 'date' || type === 'time' || type === 'datetime-local'
  return (
    <input
      {...props}
      type={type}
      className={`control ${className}`}
      onClick={(event) => {
        onClick?.(event)
        const input = event.currentTarget
        if (
          event.defaultPrevented ||
          !hasPicker ||
          input.readOnly ||
          input.matches(':disabled') ||
          typeof input.showPicker !== 'function'
        )
          return
        try {
          input.showPicker()
          event.preventDefault()
        } catch (error) {
          // Native icon/keyboard entry remains available when a browser or
          // embedding context does not allow programmatic picker activation.
          if (!(error instanceof DOMException)) throw error
        }
      }}
    />
  )
}
export function TextArea({
  className = '',
  ...props
}: ComponentProps<'textarea'>) {
  return (
    <textarea {...props} className={`control control--textarea ${className}`} />
  )
}
export function Select({ className = '', ...props }: ComponentProps<'select'>) {
  return <select {...props} className={`control ${className}`} />
}
