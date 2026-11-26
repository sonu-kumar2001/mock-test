import type { ReactNode } from 'react'
import './data-table.scss'
export function DataTable({
  caption,
  children,
}: {
  caption: string
  children: ReactNode
}) {
  return (
    <div className="data-table" role="region" aria-label={caption} tabIndex={0}>
      <table>
        <caption>{caption}</caption>
        {children}
      </table>
    </div>
  )
}
