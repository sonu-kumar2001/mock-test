import { useId, type ReactNode } from 'react'
import './panel.scss'
export function Panel({
  title,
  actions,
  children,
  footer,
}: {
  title: string
  actions?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  const id = useId()
  return (
    <section className="panel" aria-labelledby={id}>
      <div className="panel__header">
        <h2 id={id}>{title}</h2>
        {actions}
      </div>
      <div className="panel__body">{children}</div>
      {footer && <div className="panel__footer">{footer}</div>}
    </section>
  )
}
export function Workspace({
  children,
  inspector,
  footer,
}: {
  children: ReactNode
  inspector?: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className={`workspace${inspector ? ' workspace--split' : ''}`}>
      <div className="workspace__main">{children}</div>
      {inspector && (
        <aside className="workspace__inspector" aria-label="Details">
          {inspector}
        </aside>
      )}
      {footer && <div className="workspace__footer">{footer}</div>}
    </div>
  )
}
