import type { ReactNode } from 'react'
import './status-badge.scss'
export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger'
export function StatusBadge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: StatusTone
}) {
  return (
    <span className={`status-badge status-badge--${tone}`}>
      <span className="status-badge__dot" aria-hidden="true" />
      {children}
    </span>
  )
}
