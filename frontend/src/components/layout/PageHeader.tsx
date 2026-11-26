import type { ReactNode } from 'react'
import './page-header.scss'
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="page-header">
      <div>
        <h1 className="page-header__title">{title}</h1>
        {description && (
          <p className="page-header__description">{description}</p>
        )}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </div>
  )
}
export function Toolbar({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className="toolbar" role="group" aria-label={label}>
      {children}
    </div>
  )
}
