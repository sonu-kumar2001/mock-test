import { useId, type ComponentProps } from 'react'
import './forms.scss'

export function Checkbox({
  label,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & { label: string }) {
  const generatedId = useId()
  const id = props.id ?? generatedId
  return (
    <label className="choice" htmlFor={id}>
      <input {...props} id={id} type="checkbox" />
      <span>{label}</span>
    </label>
  )
}
export function RadioGroup({
  label,
  name,
  options,
  value,
  onChange,
  disabled = false,
}: {
  label: string
  name: string
  options: readonly { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const id = useId()
  return (
    <fieldset className="choice-group" disabled={disabled}>
      <legend className="field__label">{label}</legend>
      {options.map((option, index) => (
        <label className="choice" key={option.value} htmlFor={`${id}-${index}`}>
          <input
            id={`${id}-${index}`}
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  )
}
