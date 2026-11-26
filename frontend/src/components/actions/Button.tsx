import type { ComponentProps, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import './actions.scss'

type Variant = 'primary' | 'secondary' | 'ghost'
type ButtonProps = ComponentProps<'button'> & {
  variant?: Variant
  pending?: boolean
}
export function Button({
  variant = 'primary',
  pending = false,
  disabled,
  type = 'button',
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={`action action--${variant} ${className}`}
      disabled={disabled || pending}
      aria-busy={pending || props['aria-busy']}
    >
      {children}
      {pending && (
        <span className="action__pending" aria-hidden="true">
          …
        </span>
      )}
    </button>
  )
}
export function IconButton({
  label,
  children,
  ...props
}: Omit<ButtonProps, 'children'> & { label: string; children: ReactNode }) {
  return (
    <Button
      {...props}
      className={`action--icon ${props.className ?? ''}`}
      aria-label={label}
      title={label}
    >
      {children}
    </Button>
  )
}
export function ActionLink({
  variant = 'primary',
  className = '',
  ...props
}: LinkProps & { variant?: Variant }) {
  return (
    <Link {...props} className={`action action--${variant} ${className}`} />
  )
}
