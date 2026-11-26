import type { ReactNode } from 'react'
import { CircleAlert, Inbox } from 'lucide-react'
import { Button } from '../actions/Button'
import './feedback.scss'
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <Inbox className="empty-state__icon" aria-hidden="true" />
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}
export function ErrorState({
  title = 'Unable to load this content',
  message,
  onRetry,
}: {
  title?: string
  message: string
  onRetry?: () => void
}) {
  return (
    <div className="error-state" role="alert">
      <CircleAlert aria-hidden="true" />
      <div>
        <h2>{title}</h2>
        <p>{message}</p>
        {onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    </div>
  )
}
export function InlineNotice({
  children,
  tone = 'info',
}: {
  children: ReactNode
  tone?: 'info' | 'warning' | 'danger'
}) {
  return (
    <div className={`inline-notice inline-notice--${tone}`}>
      <CircleAlert size={16} aria-hidden="true" />
      <div>{children}</div>
    </div>
  )
}
export function LoadingSkeleton({
  label = 'Loading content',
  rows = 3,
}: {
  label?: string
  rows?: number
}) {
  return (
    <div className="loading-skeleton" role="status">
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: Math.min(10, Math.max(1, rows)) }, (_, index) => (
        <div className="loading-skeleton__row" key={index} aria-hidden="true" />
      ))}
    </div>
  )
}
